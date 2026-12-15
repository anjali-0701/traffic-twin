/**
 * SimulationEngine — the backend-authoritative microscopic traffic simulation.
 *
 * It drives individual vehicles along the directed links of a RoadNetwork using
 * the IDM car-following model, obeys traffic signals, reserves unsignalized
 * intersections one-crossing-at-a-time, and lets congestion EMERGE from vehicle
 * interaction and spillback rather than scripting it. Scenarios (accidents,
 * closures, surges, emergency vehicles, signal failures) mutate real simulation
 * state, so their effects propagate through the same physics.
 *
 * Units: metres, seconds, m/s. Positions are in the network's local metric plane.
 * The engine advances in fixed sub-steps (default 0.1 s) for numerical stability;
 * wall-clock pacing and speed multipliers are handled by the caller via advance().
 */

import { idmAcceleration, stoppingDistance, DEFAULT_IDM } from './idm.js';
import { SignalController } from './SignalController.js';
import { VEHICLE_TYPES, EMERGENCY_TYPE, TYPE_LIST } from './vehicleTypes.js';
import { mulberry32 } from '../utils/random.js';

const LANE_WIDTH = 3.2;
const SUBSTEP = 0.1; // s
const STOP_BUFFER = 1.2; // stop line set-back from node (m)
const RESERVATION_ZONE = 15; // m — approach distance at which a vehicle claims an unsignalized node
const CROSS_TIME = 2.4; // s — how long an unsignalized node stays reserved
const WAIT_SPEED = 0.6; // m/s below which a vehicle counts as "waiting"
const QUEUE_SPEED = 2.0; // m/s below which a vehicle near a stop line counts as queued

export class SimulationEngine {
  constructor(network, opts = {}) {
    this.network = network;
    this.rng = mulberry32(opts.seed ?? 1337);
    this.time = 0;
    this.running = false;
    this.densityFactor = opts.densityFactor ?? 0.6; // demand knob, 0..~2
    this.drivingSide = opts.drivingSide ?? 'left'; // India = left-hand traffic
    this.idm = { ...DEFAULT_IDM };

    this.vehicles = new Map();
    this.vehSeq = 0;

    this.signals = new Map(); // nodeId -> SignalController
    this.nodeReservation = new Map(); // nodeId -> { vehId, until }

    // scenario state
    this.closures = new Set(); // linkIds blocked entirely
    this.accidents = new Map(); // linkId -> { s, lane, startedAt, clearAt }
    this.incidents = []; // alert-worthy events
    this.emergencyActive = 0;
    this.completed = 0;
    this._completionWindow = []; // timestamps of completions for throughput
    this._totalTravelTime = 0;

    this.#initLinkMeta();
    this.#initEndpoints();
    this.#initSignals();
    this.baseTarget = this.#computeBaseTarget();
  }

  // ---- initialisation ------------------------------------------------------

  #initLinkMeta() {
    this.linkMeta = new Map();
    for (const link of this.network.links.values()) {
      const cum = [0];
      for (let i = 1; i < link.points.length; i++) {
        cum.push(cum[i - 1] + Math.hypot(
          link.points[i].x - link.points[i - 1].x,
          link.points[i].y - link.points[i - 1].y,
        ));
      }
      this.linkMeta.set(link.id, { link, cum, lanes: Math.max(1, link.lanes) });
    }
  }

  #initEndpoints() {
    const links = [...this.network.links.values()];
    this.sourceLinks = links.filter((l) => {
      const n = this.network.nodes.get(l.from);
      return n && n.incoming.length === 0;
    });
    if (this.sourceLinks.length < 2) this.sourceLinks = links; // dense grid fallback
    this.sinkNodes = [...this.network.nodes.values()].filter((n) => n.outgoing.length === 0);
    if (this.sinkNodes.length < 2) this.sinkNodes = [...this.network.nodes.values()];
  }

  #initSignals() {
    for (const node of this.network.intersections) {
      if (!node.signalized) continue;
      const incoming = node.incoming.map((id) => this.network.links.get(id)).filter(Boolean);
      if (incoming.length < 2) continue;
      // green roughly proportional to approach count, bounded
      const green = Math.min(30, Math.max(12, 8 + incoming.length * 3));
      this.signals.set(node.id, new SignalController(node.id, incoming, { green }));
    }
  }

  #computeBaseTarget() {
    let laneMetres = 0;
    for (const { link, lanes } of this.linkMeta.values()) laneMetres += link.length * lanes;
    // ~1 vehicle per 55 lane-metres at factor 1.0 (comfortable flowing density)
    return Math.max(10, Math.round(laneMetres / 55));
  }

  // ---- public controls -----------------------------------------------------

  start() { this.running = true; }
  pause() { this.running = false; }
  resume() { this.running = true; }

  reset() {
    this.vehicles.clear();
    this.vehSeq = 0;
    this.time = 0;
    this.completed = 0;
    this._completionWindow = [];
    this._totalTravelTime = 0;
    this.closures.clear();
    this.accidents.clear();
    this.incidents = [];
    this.emergencyActive = 0;
    this.nodeReservation.clear();
    for (const sig of this.signals.values()) { sig.setMode('fixed'); sig.restoreDefaults(); }
    this.rng = mulberry32(1337);
  }

  setDensity(factor) { this.densityFactor = Math.max(0, Math.min(3, factor)); }

  get vehicleCount() { return this.vehicles.size; }

  /** Advance the simulation by `simSeconds` of simulation time (fixed sub-steps). */
  advance(simSeconds) {
    if (!this.running) return;
    let remaining = simSeconds;
    let guard = 0;
    while (remaining > 1e-6 && guard++ < 1000) {
      const h = Math.min(SUBSTEP, remaining);
      this.#substep(h);
      remaining -= h;
    }
  }

  // ---- core step -----------------------------------------------------------

  #substep(h) {
    this.time += h;

    // 1. signals
    for (const sig of this.signals.values()) sig.update(h);

    // 2. expire reservations & accidents
    for (const [nid, r] of this.nodeReservation) if (r.until <= this.time) this.nodeReservation.delete(nid);
    for (const [lid, acc] of this.accidents) {
      if (acc.clearAt && acc.clearAt <= this.time) {
        this.accidents.delete(lid);
        this.#addIncident('accident-cleared', 'info', acc.nodeHint, `Accident on ${lid} cleared`);
      }
    }

    // 3. spawn to meet demand
    this.#spawn();

    // 4. build per-link, per-lane ordered lists (ascending s)
    const laneLists = this.#buildLaneLists();

    // 5. compute accelerations
    for (const v of this.vehicles.values()) {
      v._accel = this.#computeAccel(v, laneLists);
    }

    // 6. integrate + transitions
    for (const v of [...this.vehicles.values()]) {
      const a = v._accel;
      const link = this.network.links.get(v.link);
      if (!link) { this.vehicles.delete(v.id); continue; }
      v.speed = Math.max(0, Math.min(v.v0 * 1.05, v.speed + a * h));
      const ds = v.speed * h;
      v.s += ds;
      v.distance += ds;
      if (v.speed < WAIT_SPEED) v.waitAccum += h;

      if (v.s >= link.length) this.#transition(v, link);
    }
  }

  #buildLaneLists() {
    const map = new Map(); // linkId -> Array(lanes) of arrays
    // occupancy caches rebuilt each substep so routing/lane choice stay O(V), not O(V^2)
    this._occUsed = new Map(); // linkId -> summed vehicle length
    for (const v of this.vehicles.values()) {
      let lanes = map.get(v.link);
      if (!lanes) {
        const meta = this.linkMeta.get(v.link);
        lanes = Array.from({ length: meta ? meta.lanes : 1 }, () => []);
        map.set(v.link, lanes);
      }
      const li = Math.min(lanes.length - 1, v.lane);
      lanes[li].push(v);
      this._occUsed.set(v.link, (this._occUsed.get(v.link) || 0) + v.len);
    }
    for (const lanes of map.values()) for (const arr of lanes) arr.sort((a, b) => a.s - b.s);
    this._laneLists = map;
    return map;
  }

  #computeAccel(v, laneLists) {
    const link = this.network.links.get(v.link);
    if (!link) return 0;
    const meta = this.linkMeta.get(v.link);
    const p = v.idm;
    let accel = idmAcceleration(v.speed, v.v0, null, 0, p); // free road

    // leader in same lane
    const lanes = laneLists.get(v.link);
    const laneArr = lanes ? lanes[Math.min(lanes.length - 1, v.lane)] : null;
    if (laneArr) {
      const i = laneArr.indexOf(v);
      const leader = i >= 0 && i + 1 < laneArr.length ? laneArr[i + 1] : null;
      if (leader) {
        const gap = leader.s - leader.len - v.s;
        accel = Math.min(accel, idmAcceleration(v.speed, v.v0, gap, leader.speed, p));
      }
    }

    // accident obstacle on this link in this lane
    const acc = this.accidents.get(v.link);
    if (acc && acc.lane === v.lane && acc.s >= v.s) {
      const gap = acc.s - v.s;
      // try to merge into an open adjacent lane if room, else brake
      if (!this.#tryLaneChange(v, acc.lane, laneLists)) {
        accel = Math.min(accel, idmAcceleration(v.speed, v.v0, gap, 0, p));
      }
    }

    // end-of-link constraint (signal / unsignalized reservation / spillback / closure)
    const distToStop = link.length - v.s - STOP_BUFFER;
    const mustStop = this.#endConstraint(v, link, meta, laneLists, distToStop);
    if (mustStop) {
      accel = Math.min(accel, idmAcceleration(v.speed, v.v0, Math.max(0.05, distToStop), 0, p));
    }
    return accel;
  }

  /**
   * Decide whether vehicle v must stop at the end of its current link.
   * Returns true when a red/stop condition, an unavailable next link, a reserved
   * unsignalized node, or downstream spillback blocks entry to the node.
   */
  #endConstraint(v, link, meta, laneLists, distToStop) {
    const node = this.network.nodes.get(link.to);
    if (!node) return true;

    // determine the next link the vehicle intends to take
    const next = this.#intendedNext(v, link, node);

    // 1. next link unavailable (closed / dead-end sink / no successor)
    if (!next) {
      // sink or dead-end: stop at the line (vehicle will despawn on arrival)
      return node.outgoing.length === 0 ? false : true; // true sink => roll in and despawn
    }
    if (this.closures.has(next.id)) return true;

    // 2. emergency preemption / yield: if an emergency vehicle is crossing this node soon, yield
    // (handled via signal preempt + reservation below)

    // 3. signal control
    const sig = this.signals.get(node.id);
    if (sig) {
      const state = sig.stateFor(link.id);
      if (state === 'red') return true;
      if (state === 'yellow') {
        // stop if we can do so comfortably, otherwise clear the intersection
        const canStop = stoppingDistance(v.speed, v.idm.b) < distToStop;
        if (canStop && distToStop > 0) return true;
      }
    } else if (node.isIntersection && this.#competing(node) && distToStop < RESERVATION_ZONE) {
      // 4. unsignalized intersection — one-crossing-at-a-time reservation
      const r = this.nodeReservation.get(node.id);
      if (r && r.vehId !== v.id && r.until > this.time) return true;
      // claim it (bias toward higher road tier by only claiming when closest handled implicitly)
      this.nodeReservation.set(node.id, { vehId: v.id, until: this.time + CROSS_TIME });
    }

    // 5. spillback — do not enter a next link whose entry is occupied
    if (distToStop < 6) {
      const lanes = laneLists.get(next.id);
      if (lanes) {
        const entryLane = lanes[0] || [];
        const nearest = entryLane[0]; // smallest s on next link
        if (nearest && nearest.s < nearest.len + this.idm.s0 + 0.5) {
          // check every lane: blocked only if ALL entry lanes are occupied
          const anyOpen = lanes.some((arr) => !arr[0] || arr[0].s >= arr[0].len + this.idm.s0 + 0.5);
          if (!anyOpen) return true;
        }
      }
    }
    return false;
  }

  #competing(node) {
    // more than one distinct approach direction => crossing conflict possible
    return node.incoming.length > 1;
  }

  #intendedNext(v, link, node) {
    // follow the route if the next hop is a valid successor; else choose a successor
    const routeNext = v.route[v.routeIdx + 1];
    if (routeNext && link.successors.includes(routeNext) && !this.closures.has(routeNext)) {
      return this.network.links.get(routeNext);
    }
    const open = link.successors.filter((id) => !this.closures.has(id));
    if (open.length === 0) return null;
    // traffic-aware: prefer the successor with the most downstream free space
    let best = null, bestScore = -Infinity;
    for (const id of open) {
      const l = this.network.links.get(id);
      const occ = this.#linkOccupancy(id);
      const score = (1 - occ) + this.rng() * 0.15; // slight randomness to spread flow
      if (score > bestScore) { bestScore = score; best = l; }
    }
    return best;
  }

  #linkOccupancy(linkId) {
    const meta = this.linkMeta.get(linkId);
    if (!meta) return 1;
    const used = this._occUsed ? (this._occUsed.get(linkId) || 0) : 0;
    return Math.min(1, used / Math.max(1, meta.link.length * meta.lanes));
  }

  #tryLaneChange(v, blockedLane, laneLists) {
    const meta = this.linkMeta.get(v.link);
    if (!meta || meta.lanes < 2) return false;
    const candidates = [v.lane - 1, v.lane + 1].filter((l) => l >= 0 && l < meta.lanes && l !== blockedLane);
    const lanes = laneLists.get(v.link);
    for (const cand of candidates) {
      const arr = lanes ? lanes[cand] : [];
      // need a clear gap around v.s
      const conflict = arr.some((o) => Math.abs(o.s - v.s) < o.len + v.len + 2);
      if (!conflict) { v.lane = cand; return true; }
    }
    return false;
  }

  #transition(v, link) {
    const node = this.network.nodes.get(link.to);
    const next = this.#intendedNext(v, link, node);
    // despawn at sinks, dead-ends, or when the route is complete
    const routeComplete = v.routeIdx >= v.route.length - 1;
    if (!next || (node && node.outgoing.length === 0) || (routeComplete && this.rng() < 0.6)) {
      this.#complete(v);
      return;
    }
    v.s -= link.length;
    if (v.s < 0) v.s = 0;
    v.link = next.id;
    v.routeIdx = v.route.indexOf(next.id) >= 0 ? v.route.indexOf(next.id) : v.routeIdx + 1;
    // assign lane on the new link: pick the least-occupied lane
    const nmeta = this.linkMeta.get(next.id);
    v.lane = this.#leastOccupiedLane(next.id, nmeta.lanes);
    v.v0 = Math.min(next.maxspeedMs * v.speedFactor, 33);
    // release node reservation if v held it
    const r = this.nodeReservation.get(node.id);
    if (r && r.vehId === v.id) this.nodeReservation.delete(node.id);
  }

  #leastOccupiedLane(linkId, lanes) {
    const laneArr = this._laneLists ? this._laneLists.get(linkId) : null;
    if (!laneArr) return 0;
    const counts = new Array(lanes).fill(0);
    for (let i = 0; i < lanes; i++) counts[i] = laneArr[i] ? laneArr[i].length : 0;
    let min = 0;
    for (let i = 1; i < lanes; i++) if (counts[i] < counts[min]) min = i;
    return min;
  }

  #complete(v) {
    this.completed++;
    this._totalTravelTime += this.time - v.spawnTime;
    this._completionWindow.push(this.time);
    if (v.isEmergency) {
      this.emergencyActive = Math.max(0, this.emergencyActive - 1);
      this.#clearEmergencyPreempts();
      this.#addIncident('emergency-cleared', 'info', null, `Emergency vehicle ${v.id} reached destination`);
    }
    this.vehicles.delete(v.id);
  }

  // ---- spawning ------------------------------------------------------------

  #spawn() {
    const target = Math.round(this.baseTarget * this.densityFactor);
    let budget = 4; // cap spawns per substep to avoid bursts
    while (this.vehicles.size < target && budget-- > 0) {
      if (!this.#spawnOne()) break;
    }
  }

  #spawnOne(forceType = null) {
    const src = this.rng.pick(this.sourceLinks);
    if (!src || this.closures.has(src.id)) return false;
    const meta = this.linkMeta.get(src.id);
    const lane = this.rng.int(meta.lanes);
    // entry must be clear
    for (const v of this.vehicles.values()) {
      if (v.link === src.id && v.lane === lane && v.s < v.len + this.idm.s0 + 3) return false;
    }
    const typeName = forceType || this.rng.weighted(TYPE_LIST, (t) => VEHICLE_TYPES[t].weight);
    const spec = forceType === '__emergency' ? EMERGENCY_TYPE : VEHICLE_TYPES[typeName];
    const route = this.#planRoute(src);
    const v = {
      id: `v${this.vehSeq++}`,
      type: forceType === '__emergency' ? 'emergency' : typeName,
      isEmergency: forceType === '__emergency',
      link: src.id,
      s: 0,
      lane,
      speed: Math.min(src.maxspeedMs * 0.5, 8),
      len: spec.len,
      speedFactor: spec.speedFactor,
      v0: Math.min(src.maxspeedMs * spec.speedFactor, 33),
      idm: { ...this.idm, a: spec.accel, b: spec.decel },
      route,
      routeIdx: 0,
      spawnTime: this.time,
      waitAccum: 0,
      distance: 0,
    };
    this.vehicles.set(v.id, v);
    return true;
  }

  #planRoute(srcLink) {
    // route from the end of the source link to a random sink node
    for (let attempt = 0; attempt < 4; attempt++) {
      const sink = this.rng.pick(this.sinkNodes);
      if (!sink || sink.id === srcLink.from) continue;
      const res = this.network.graph.astar(srcLink.to, sink.id, { speedForHeuristic: 14 });
      if (res && res.edges.length) return [srcLink.id, ...res.edges];
    }
    return [srcLink.id];
  }

  // ---- scenario API --------------------------------------------------------

  closeLink(linkId) {
    const link = this.network.links.get(linkId);
    if (!link) return false;
    this.closures.add(linkId);
    this.network.graph.setBlocked(linkId, true);
    // also block the opposite direction of the same physical road if present
    for (const l of this.network.links.values()) {
      if (l.wayId === link.wayId && l.from === link.to && l.to === link.from) {
        this.closures.add(l.id);
        this.network.graph.setBlocked(l.id, true);
      }
    }
    this.#rerouteAffected();
    this.#addIncident('road-closure', 'warning', link.to, `Road closed: ${link.name || linkId}`);
    return true;
  }

  reopenLink(linkId) {
    const link = this.network.links.get(linkId);
    if (!link) return false;
    for (const l of this.network.links.values()) {
      if (l.wayId === link.wayId) { this.closures.delete(l.id); this.network.graph.setBlocked(l.id, false); }
    }
    this.#addIncident('road-reopened', 'info', link.to, `Road reopened: ${link.name || linkId}`);
    return true;
  }

  triggerAccident(linkId, { lane = 0, durationSec = 90 } = {}) {
    const link = this.network.links.get(linkId);
    if (!link) return false;
    const s = link.length * this.rng.range(0.4, 0.7);
    this.accidents.set(linkId, {
      s, lane: Math.min(lane, (this.linkMeta.get(linkId)?.lanes ?? 1) - 1),
      startedAt: this.time, clearAt: this.time + durationSec, nodeHint: link.to,
    });
    // if single-lane road, an accident effectively closes it
    if ((this.linkMeta.get(linkId)?.lanes ?? 1) <= 1) {
      this.network.graph.setWeight(linkId, (link.length / Math.max(2, link.maxspeedMs)) * 8);
    }
    this.#addIncident('accident', 'critical', link.to, `Accident on ${link.name || linkId} (lane ${lane})`);
    return true;
  }

  /** Spawn an emergency vehicle routed to a destination, with signal preemption along the way. */
  spawnEmergency() {
    const ok = this.#spawnOne('__emergency');
    if (ok) {
      this.emergencyActive++;
      this.#addIncident('emergency', 'warning', null, 'Emergency vehicle dispatched — signal priority engaged');
    }
    return ok;
  }

  setSignalFailure(nodeId, failed = true) {
    const sig = this.signals.get(nodeId);
    if (!sig) return false;
    sig.setMode(failed ? 'failed' : 'fixed');
    this.#addIncident(failed ? 'signal-failure' : 'signal-restored',
      failed ? 'critical' : 'info', nodeId,
      failed ? `Signal failure at ${nodeId} — safe all-stop fallback` : `Signal restored at ${nodeId}`);
    return true;
  }

  #clearEmergencyPreempts() {
    if (this.emergencyActive === 0) for (const sig of this.signals.values()) sig.clearPreempt();
  }

  /** Apply emergency signal preemption: any signal on an emergency vehicle's near-path goes green. */
  #updateEmergencyPreemption() {
    if (this.emergencyActive === 0) return;
    for (const v of this.vehicles.values()) {
      if (!v.isEmergency) continue;
      const link = this.network.links.get(v.link);
      if (!link) continue;
      const sig = this.signals.get(link.to);
      if (sig) sig.preempt(link.id);
    }
  }

  #rerouteAffected() {
    for (const v of this.vehicles.values()) {
      const remaining = v.route.slice(v.routeIdx);
      if (remaining.some((id) => this.closures.has(id))) {
        const link = this.network.links.get(v.link);
        if (!link) continue;
        const sink = this.network.nodes.get(v.route[v.route.length - 1])
          || this.rng.pick(this.sinkNodes);
        const res = this.network.graph.astar(link.to, sink.id, { speedForHeuristic: 14 });
        if (res && res.edges.length) { v.route = [v.link, ...res.edges]; v.routeIdx = 0; }
      }
    }
  }

  #addIncident(type, severity, nodeId, message) {
    this.incidents.unshift({
      id: `inc${this.incidents.length}-${Math.round(this.time)}`,
      type, severity, nodeId, message, at: +this.time.toFixed(1),
    });
    if (this.incidents.length > 50) this.incidents.length = 50;
  }

  // ---- geometry / snapshot -------------------------------------------------

  worldPose(v) {
    const meta = this.linkMeta.get(v.link);
    if (!meta) return { x: 0, y: 0, h: 0 };
    const { link, cum } = meta;
    const s = Math.max(0, Math.min(v.s, link.length));
    let i = 1;
    while (i < cum.length && cum[i] < s) i++;
    const a = link.points[i - 1];
    const b = link.points[i] || a;
    const segLen = Math.max(1e-3, cum[i] - cum[i - 1]);
    const t = (s - cum[i - 1]) / segLen;
    const h = Math.atan2(b.y - a.y, b.x - a.x);
    let x = a.x + (b.x - a.x) * t;
    let y = a.y + (b.y - a.y) * t;
    // lateral lane offset (left-hand or right-hand driving)
    const sign = this.drivingSide === 'left' ? 1 : -1;
    const off = LANE_WIDTH * (v.lane + 0.5) * sign;
    x += -Math.sin(h) * off;
    y += Math.cos(h) * off;
    return { x, y, h };
  }

  // ---- metrics -------------------------------------------------------------

  computeMetrics() {
    const perLink = new Map();
    for (const [id, meta] of this.linkMeta) {
      perLink.set(id, { count: 0, speedSum: 0, queue: 0, usedLen: 0 });
    }
    let speedSum = 0, waitSum = 0, movingCount = 0;
    for (const v of this.vehicles.values()) {
      const m = perLink.get(v.link);
      if (m) {
        m.count++;
        m.speedSum += v.speed;
        m.usedLen += v.len;
        const link = this.network.links.get(v.link);
        if (v.speed < QUEUE_SPEED && link && v.s > link.length - 60) m.queue++;
      }
      speedSum += v.speed;
      waitSum += v.waitAccum;
      if (v.speed > WAIT_SPEED) movingCount++;
    }

    const linkStats = {};
    let freeFlowWeighted = 0, actualWeighted = 0, totalLen = 0;
    for (const [id, m] of perLink) {
      const meta = this.linkMeta.get(id);
      const link = meta.link;
      const meanSpeed = m.count ? m.speedSum / m.count : link.maxspeedMs;
      const ratio = Math.max(0, Math.min(1, meanSpeed / Math.max(1, link.maxspeedMs)));
      const occupancy = Math.min(1, m.usedLen / Math.max(1, link.length * meta.lanes));
      const density = (m.count / Math.max(1, link.length / 1000)) / meta.lanes; // veh/km/lane
      linkStats[id] = {
        count: m.count,
        meanSpeed: +meanSpeed.toFixed(2),
        speedRatio: +ratio.toFixed(3),
        occupancy: +occupancy.toFixed(3),
        density: +density.toFixed(1),
        queue: m.queue,
        level: this.#level(ratio, m.count),
      };
      if (m.count > 0) {
        // vehicle-weighted so congestion reflects what drivers actually experience
        // (a single slow car on an empty link barely moves the index)
        freeFlowWeighted += link.maxspeedMs * m.count;
        actualWeighted += meanSpeed * m.count;
        totalLen += m.count;
      }
    }

    const avgSpeed = this.vehicles.size ? speedSum / this.vehicles.size : 0;
    const congestionIndex = totalLen > 0
      ? +(1 - actualWeighted / Math.max(1, freeFlowWeighted)).toFixed(3)
      : 0;
    // throughput: completions in the last 60 s of sim time, scaled to per-hour
    const windowStart = this.time - 60;
    this._completionWindow = this._completionWindow.filter((t) => t >= windowStart);
    const throughputPerHour = Math.round((this._completionWindow.length / 60) * 3600);
    const avgWait = this.vehicles.size ? waitSum / this.vehicles.size : 0;
    const health = Math.max(0, Math.round(100 - congestionIndex * 100 - this.incidents
      .filter((i) => i.severity === 'critical').length * 3));

    return {
      time: +this.time.toFixed(1),
      vehicles: this.vehicles.size,
      movingCount,
      avgSpeed: +avgSpeed.toFixed(2),
      avgSpeedKmh: +(avgSpeed * 3.6).toFixed(1),
      congestionIndex,
      avgWaitSec: +avgWait.toFixed(1),
      throughputPerHour,
      completedTrips: this.completed,
      activeIncidents: this.incidents.filter((i) => i.severity !== 'info').length,
      emergencyActive: this.emergencyActive,
      intersections: this.network.intersections.length,
      signals: this.signals.size,
      networkHealth: health,
      linkStats,
    };
  }

  vehicleTypeDistribution() {
    const dist = {};
    for (const v of this.vehicles.values()) dist[v.type] = (dist[v.type] || 0) + 1;
    return dist;
  }

  /** Current intersection-level stats (for the Intersections page). */
  intersectionStats() {
    const metrics = this.computeMetrics().linkStats;
    const out = [];
    for (const node of this.network.intersections) {
      let count = 0, queue = 0, waitSum = 0, waitN = 0, speedSum = 0;
      for (const lid of node.incoming) {
        const s = metrics[lid];
        if (s) { count += s.count; queue += s.queue; speedSum += s.meanSpeed; }
      }
      for (const v of this.vehicles.values()) {
        if (node.incoming.includes(v.link)) { waitSum += v.waitAccum; waitN++; }
      }
      const sig = this.signals.get(node.id);
      out.push({
        id: node.id,
        lat: node.geo.lat, lon: node.geo.lon, x: +node.pos.x.toFixed(1), y: +node.pos.y.toFixed(1),
        signalized: node.signalized,
        connectedRoads: node.incoming.length + node.outgoing.length,
        vehicleCount: count,
        queueLength: queue,
        avgWaitSec: waitN ? +(waitSum / waitN).toFixed(1) : 0,
        congestion: count === 0 ? 'empty' : this.#level(
          node.incoming.length ? speedSum / node.incoming.length / 15 : 1, count),
        signal: sig ? { mode: sig.mode, phaseIndex: sig.phaseIndex, cycleLength: +sig.cycleLength().toFixed(1), greenDurations: sig.greenDurations } : null,
      });
    }
    return out.sort((a, b) => b.vehicleCount - a.vehicleCount);
  }

  #level(ratio, count) {
    if (count === 0) return 'empty';
    if (ratio > 0.65) return 'smooth';
    if (ratio > 0.4) return 'moderate';
    if (ratio > 0.2) return 'heavy';
    return 'critical';
  }

  /** Compact live snapshot for Socket.IO broadcast (vehicles, signals, metrics). */
  snapshot({ includeMetrics = true } = {}) {
    this.#updateEmergencyPreemption();
    const vehicles = [];
    for (const v of this.vehicles.values()) {
      const pose = this.worldPose(v);
      vehicles.push([
        v.id, +pose.x.toFixed(2), +pose.y.toFixed(2), +pose.h.toFixed(3),
        v.type, +v.speed.toFixed(2), v.lane,
      ]);
    }
    const signals = [];
    for (const sig of this.signals.values()) {
      signals.push({ nodeId: sig.nodeId, sub: sig.sub, phaseIndex: sig.phaseIndex, mode: sig.mode, states: Object.fromEntries(sig._state) });
    }
    return {
      time: +this.time.toFixed(2),
      running: this.running,
      vehicles, // [id, x, y, heading, type, speed, lane]
      signals,
      incidents: this.incidents.slice(0, 12),
      metrics: includeMetrics ? this.computeMetrics() : undefined,
    };
  }
}

export default SimulationEngine;
