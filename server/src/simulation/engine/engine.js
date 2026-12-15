/**
 * engine.js
 * -----------------------------------------------------------------------------
 * The traffic simulation engine. This is the single source of truth that
 * powers the 3D map, the dashboard, the analytics and the comparisons.
 *
 * Design in one paragraph:
 *   Vehicles move along directed road edges using a simplified Intelligent
 *   Driver Model (IDM) for car-following. Each vehicle reacts to (a) the
 *   vehicle ahead, (b) stationary obstacles from incidents, and (c) the traffic
 *   signal at the end of its road. Signals cycle green→yellow→all-red and can
 *   run in fixed-time (manual) or demand-responsive (smart) mode. Every tick we
 *   recompute network-wide metrics; once per simulated second we sample them
 *   into a rolling history used by analytics and prediction.
 *
 * The engine is deterministic for a given seed + fixed dt, which is what makes
 * the before/after comparison fair.
 */

import { GRID, VEHICLE_TYPES, IDM, VOLUME_PRESETS, SIM, CONGESTION_BANDS } from '../constants.js';
import { createRng } from '../rng.js';
import { buildNetwork } from '../network.js';
import { SignalController } from '../signals/signalController.js';
import { IncidentManager } from '../incidents/incidentManager.js';
import { createVehicle, pickVehicleType, chooseNextEdge } from '../vehicles/vehicle.js';

export class Engine {
  constructor({ seed = 7, volume = 'medium', signalMode = 'manual' } = {}) {
    this.seed = seed;
    this.network = buildNetwork(seed);
    this.reset({ volume, signalMode });
  }

  // ── Lifecycle / controls ───────────────────────────────────────────────
  reset({ volume = this.volumeKey, signalMode = this.signalMode } = {}) {
    this.rng = createRng(this.seed * 1000 + 1);
    this.signals = new SignalController(this.network, this.rng);
    this.signals.setMode(signalMode);
    this.incidents = new IncidentManager(this.network);
    this.vehicles = [];
    this.volumeKey = VOLUME_PRESETS[volume] ? volume : 'medium';
    this.signalMode = signalMode;
    this.speed = SIM.DEFAULT_SPEED;
    this.simTime = 0;
    this.running = false;
    this.spawnAccumulator = 0;
    this.autoSpawn = true; // false => demand comes from a scripted schedule
    this._pending = []; // scripted spawns waiting for a clear entry
    this.arrivals = []; // sim-times of vehicles that completed a trip (throughput)
    this.history = []; // sampled metric records
    this._lastSample = 0;
    this._metrics = this._emptyMetrics();
  }

  start() { this.running = true; }
  pause() { this.running = false; }
  resume() { this.running = true; }
  setSpeed(mult) {
    this.speed = Math.max(SIM.MIN_SPEED, Math.min(SIM.MAX_SPEED, Number(mult) || 1));
  }
  setVolume(key) { if (VOLUME_PRESETS[key]) this.volumeKey = key; }
  setSignalMode(mode) { this.signalMode = mode; this.signals.setMode(mode); }
  setTiming(nodeId, timings) { this.signals.setTiming(nodeId, timings); }
  addIncident(spec) { return this.incidents.add(spec, this.simTime); }
  removeIncident(id) { return this.incidents.remove(id); }

  // ── Main step ──────────────────────────────────────────────────────────
  /**
   * Advance the simulation. `realDt` is wall-clock seconds; it is scaled by the
   * speed multiplier and clamped so a single lag spike cannot teleport cars.
   */
  step(realDt) {
    if (!this.running) return;
    const dt = Math.min(SIM.MAX_DT, realDt) * this.speed;
    if (dt <= 0) return;
    this.simTime += dt;

    this.incidents.update(this.simTime);
    if (this.autoSpawn) this._spawn(dt);
    else this._flushPending();

    const byEdge = this._indexVehiclesByEdge();
    this.signals.update(dt, (nodeId) => this._queueDemand(nodeId, byEdge));

    // Move vehicles (iterate a copy so despawns don't disturb the loop).
    for (const veh of [...this.vehicles]) this._advanceVehicle(veh, dt, byEdge);

    this._computeMetrics();
    this._sampleHistory();
  }

  // ── Spawning ─────────────────────────────────────────────────────────────
  _spawn(dt) {
    const preset = VOLUME_PRESETS[this.volumeKey];
    const surge = this.incidents.surgeMultiplier();
    const targetCap = Math.round(preset.target * surge);
    this.spawnAccumulator += preset.spawnPerSec * surge * dt;

    while (this.spawnAccumulator >= 1 && this.vehicles.length < targetCap) {
      this.spawnAccumulator -= 1;
      const edge = this._pickEntryEdge();
      if (!edge) break; // nowhere free to enter right now
      const type = pickVehicleType(this.rng);
      this.vehicles.push(createVehicle(edge, type, this.rng));
    }
    if (this.spawnAccumulator > 3) this.spawnAccumulator = 3; // don't bank spawns
  }

  /** Queue a scripted spawn (used by the fair before/after comparison). */
  scheduleSpawn(entryEdgeId, type) {
    this._pending.push({ entryEdgeId, type });
  }

  /** Place pending scripted spawns as soon as their entry edge is clear. */
  _flushPending() {
    if (this._pending.length === 0) return;
    const still = [];
    for (const p of this._pending) {
      const edge = this.network._edgeIndex.get(p.entryEdgeId);
      const clear =
        edge &&
        !this.incidents.isEdgeClosed(edge.id) &&
        !this.vehicles.some((v) => v.edgeId === edge.id && v.s < v.def.length + IDM.MIN_GAP + 3);
      if (clear) this.vehicles.push(createVehicle(edge, p.type, this.rng));
      else still.push(p);
    }
    this._pending = still;
  }

  _pickEntryEdge() {
    // Entry edges start at a boundary intersection and head inward.
    const boundaryEdges = this.network.edges.filter((e) => {
      const from = this.network._getNode(...e.from.split('_').slice(1).map(Number));
      return from.boundary && !this.incidents.isEdgeClosed(e.id);
    });
    // A few random tries to find one with a clear entry.
    for (let i = 0; i < 6; i += 1) {
      const e = this.rng.pick(boundaryEdges);
      if (!e) break;
      const clear = !this.vehicles.some(
        (v) => v.edgeId === e.id && v.s < v.def.length + IDM.MIN_GAP + 3
      );
      if (clear) return e;
    }
    return null;
  }

  // ── Car-following for one vehicle ─────────────────────────────────────────
  _advanceVehicle(veh, dt, byEdge) {
    const edge = this.network._edgeIndex.get(veh.edgeId);
    const v0 = veh.def.freeFlow;

    // Gather the most restrictive constraint ahead as {gap, leadV}.
    let gap = Infinity;
    let leadV = 0;

    // (a) vehicle directly ahead on the same edge
    const lead = this._leaderOnEdge(veh, byEdge.get(veh.edgeId));
    if (lead) {
      const g = lead.s - lead.def.length - veh.s;
      if (g < gap) { gap = g; leadV = lead.v; }
    }

    // (b) incident obstacles ahead on this edge (treated as stopped)
    for (const obs of this.incidents.obstaclesOn(veh.edgeId)) {
      if (obs.s > veh.s) {
        const g = obs.s - obs.length - veh.s;
        if (g < gap) { gap = g; leadV = 0; }
      }
    }

    // (c) the signal at the end of this edge (red/yellow => stop line is a wall)
    const light = this.signals.stateFor(edge.to, edge.axis);
    const mustStop = light === 'red' || light === 'yellow';
    if (mustStop && veh.s < edge.stopLine) {
      const g = edge.stopLine - veh.s;
      if (g < gap) { gap = g; leadV = 0; }
    }

    // (d) if green and near the end, respect the first car on the next edge
    if (!mustStop && edge.length - veh.s < 20) {
      const next = chooseNextEdge(this.network, this.incidents, edge, this.rng);
      if (next) {
        const firstAhead = this._firstOnEdge(byEdge.get(next.id));
        if (firstAhead) {
          const g = (edge.length - veh.s) + (firstAhead.s - firstAhead.def.length);
          if (g < gap) { gap = g; leadV = firstAhead.v; }
        }
      }
    }

    // IDM acceleration.
    veh.accel = this._idmAccel(veh.v, v0, gap, leadV, veh.def);
    veh.v = Math.max(0, Math.min(v0 * 1.1, veh.v + veh.accel * dt));
    veh.s += veh.v * dt;

    // Hard safety clamp: never roll past a red stop line.
    if (mustStop && veh.s > edge.stopLine) { veh.s = edge.stopLine; veh.v = 0; }

    // Waiting-time accounting.
    if (veh.v < IDM.STOP_SPEED) veh.waited += dt;

    // Crossed the intersection?
    if (veh.s >= edge.length && !mustStop) {
      this._crossIntersection(veh, edge);
    }
  }

  _idmAccel(v, v0, gap, leadV, def) {
    const free = def.accel * (1 - (v / v0) ** IDM.DELTA);
    if (!Number.isFinite(gap)) return free; // open road
    const g = Math.max(gap, 0.1);
    const dv = v - leadV;
    const sStar =
      IDM.MIN_GAP +
      Math.max(0, v * IDM.TIME_HEADWAY + (v * dv) / (2 * Math.sqrt(def.accel * def.brake)));
    const interaction = (sStar / g) ** 2;
    let a = def.accel * (1 - (v / v0) ** IDM.DELTA - interaction);
    if (gap <= 0) a = -def.brake; // overlapping: emergency brake
    return Math.max(-def.brake * 1.5, a);
  }

  _crossIntersection(veh, edge) {
    const node = this.network._getNode(...edge.to.split('_').slice(1).map(Number));
    // Boundary intersections act as exits: half the time the trip ends here.
    if (node.boundary && this.rng.next() < 0.5) {
      this._despawn(veh, true);
      return;
    }
    const next = chooseNextEdge(this.network, this.incidents, edge, this.rng);
    if (!next) { this._despawn(veh, true); return; }
    veh.s -= edge.length; // carry the overshoot onto the new edge
    veh.edgeId = next.id;
    veh.cameFrom = next.from;
  }

  _despawn(veh, arrived) {
    const i = this.vehicles.indexOf(veh);
    if (i >= 0) this.vehicles.splice(i, 1);
    if (arrived) this.arrivals.push(this.simTime);
  }

  // ── Indexing & queues ──────────────────────────────────────────────────
  _indexVehiclesByEdge() {
    const map = new Map();
    for (const v of this.vehicles) {
      if (!map.has(v.edgeId)) map.set(v.edgeId, []);
      map.get(v.edgeId).push(v);
    }
    for (const arr of map.values()) arr.sort((a, b) => a.s - b.s);
    return map;
  }

  _leaderOnEdge(veh, arr) {
    if (!arr) return null;
    let best = null;
    for (const other of arr) {
      if (other === veh) continue;
      if (other.s > veh.s && (!best || other.s < best.s)) best = other;
    }
    return best;
  }

  _firstOnEdge(arr) {
    if (!arr || arr.length === 0) return null;
    return arr[0]; // lowest s (closest to the edge start / intersection exit)
  }

  _queueDemand(nodeId, byEdge) {
    let ns = 0;
    let ew = 0;
    for (const e of this.network.edges) {
      if (e.to !== nodeId) continue;
      const arr = byEdge.get(e.id);
      if (!arr) continue;
      const queued = arr.filter(
        (v) => v.v < 0.6 && v.s > e.stopLine - 45
      ).length;
      if (e.axis === 'V') ns += queued; else ew += queued;
    }
    return { ns, ew };
  }

  // ── Metrics ────────────────────────────────────────────────────────────
  _emptyMetrics() {
    return {
      vehicleCount: 0,
      avgSpeedKmh: 0,
      congestionIndex: 0,
      congestionLevel: 'Free flow',
      congestionColor: '#49C9B0',
      avgWaitSec: 0,
      totalQueue: 0,
      avgQueue: 0,
      activeIncidents: 0,
      throughputPerMin: 0,
      efficiency: 100,
      intersections: this.network.nodes.length,
    };
  }

  _computeMetrics() {
    const n = this.vehicles.length;
    let sumV = 0;
    let sumV0 = 0;
    let sumWait = 0;
    for (const v of this.vehicles) {
      sumV += v.v;
      sumV0 += v.def.freeFlow;
      sumWait += v.waited;
    }
    const avgV = n ? sumV / n : 0;
    const avgV0 = n ? sumV0 / n : 14;
    const ratio = avgV0 ? avgV / avgV0 : 1;

    // queues across all intersections
    const byEdge = this._indexVehiclesByEdge();
    let totalQueue = 0;
    for (const node of this.network.nodes) {
      const { ns, ew } = this._queueDemand(node.id, byEdge);
      totalQueue += ns + ew;
    }
    const avgQueue = totalQueue / this.network.nodes.length;

    // throughput: arrivals within the last 60 sim-seconds
    this.arrivals = this.arrivals.filter((t) => this.simTime - t <= 60);
    const throughputPerMin = this.arrivals.length;

    const band = CONGESTION_BANDS.find((b) => ratio <= b.max);
    const congestionIndex = Math.max(0, Math.min(100, Math.round((1 - ratio) * 100)));
    const efficiency = Math.max(
      0,
      Math.min(100, Math.round(ratio * 70 + (1 - Math.min(1, avgQueue / 6)) * 30))
    );

    this._metrics = {
      vehicleCount: n,
      avgSpeedKmh: +(avgV * 3.6).toFixed(1),
      congestionIndex,
      congestionLevel: band.level,
      congestionColor: band.color,
      avgWaitSec: +(n ? sumWait / n : 0).toFixed(1),
      totalQueue,
      avgQueue: +avgQueue.toFixed(2),
      activeIncidents: this.incidents.active.length,
      throughputPerMin,
      efficiency,
      intersections: this.network.nodes.length,
    };
  }

  _sampleHistory() {
    if (this.simTime - this._lastSample < SIM.HISTORY_SAMPLE) return;
    this._lastSample = this.simTime;
    this.history.push({
      t: +this.simTime.toFixed(1),
      vehicles: this._metrics.vehicleCount,
      avgSpeed: this._metrics.avgSpeedKmh,
      avgWait: this._metrics.avgWaitSec,
      queue: this._metrics.avgQueue,
      congestion: this._metrics.congestionIndex,
      efficiency: this._metrics.efficiency,
      throughput: this._metrics.throughputPerMin,
    });
    const maxLen = Math.ceil(SIM.HISTORY_SECONDS / SIM.HISTORY_SAMPLE);
    if (this.history.length > maxLen) this.history.shift();
  }

  /** Current queue load per intersection (used by prediction & signal UI). */
  nodeQueues() {
    const byEdge = this._indexVehiclesByEdge();
    return this.network.nodes.map((node) => {
      const { ns, ew } = this._queueDemand(node.id, byEdge);
      return { nodeId: node.id, x: node.x, z: node.z, ns, ew, total: ns + ew };
    });
  }

  // ── Snapshots ────────────────────────────────────────────────────────────
  get metrics() { return this._metrics; }

  /** Dynamic state streamed to the client every tick. */
  snapshot() {
    const vehicles = this.vehicles.map((v) => {
      const e = this.network._edgeIndex.get(v.edgeId);
      const t = v.s / e.length;
      return {
        id: v.id,
        type: v.type,
        x: +(e.ax + (e.bx - e.ax) * t).toFixed(2),
        z: +(e.az + (e.bz - e.az) * t).toFixed(2),
        h: +e.heading.toFixed(3),
        v: +v.v.toFixed(2),
        brake: v.accel < -0.6,
        wait: v.v < IDM.STOP_SPEED,
      };
    });
    return {
      t: +this.simTime.toFixed(1),
      running: this.running,
      speed: this.speed,
      volume: this.volumeKey,
      signalMode: this.signalMode,
      metrics: this._metrics,
      vehicles,
      signals: this.signals.snapshot(),
      incidents: this.incidents.snapshot(this.simTime),
    };
  }
}
