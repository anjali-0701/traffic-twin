/**
 * SimulationManager — owns the live, backend-authoritative simulations and their
 * timing loops, broadcasts compact snapshots over Socket.IO, keeps an in-memory
 * metric history (for analytics/prediction even without a database), and persists
 * periodic snapshots + alerts when MongoDB is connected.
 *
 * A single shared "default" simulation backs the live command-centre view that all
 * connected clients observe and control; additional simulations can be created by id.
 */

import { SimulationEngine } from './SimulationEngine.js';
import { RoadNetwork } from '../core/RoadNetwork.js';
import { generateSampleNetwork } from '../services/sampleNetwork.js';
import { env } from '../config/env.js';
import { dbReady } from '../config/db.js';

const DEFAULT_ID = 'default';

export class SimulationManager {
  constructor() {
    this.sims = new Map(); // id -> entry
    this.io = null;
    this.models = null; // { TrafficSnapshot, TrafficAlert } injected after DB connect
  }

  setIO(io) { this.io = io; }
  setModels(models) { this.models = models; }

  room(id) { return `sim:${id}`; }

  /** Lazily create the default sim from a labelled sample network until a real area is loaded. */
  getDefault() {
    if (!this.sims.has(DEFAULT_ID)) {
      const sample = generateSampleNetwork({ areaName: 'Sample Grid (synthetic)' });
      const net = RoadNetwork.build(sample.elements, { bbox: sample.bbox, source: 'sample', areaName: sample.areaName });
      this.#createEntry(DEFAULT_ID, net, { densityFactor: 0.6 });
    }
    return this.sims.get(DEFAULT_ID);
  }

  get(id) { return this.sims.get(id); }

  list() {
    return [...this.sims.values()].map((e) => ({
      id: e.id, running: e.engine.running, scenario: e.scenario,
      vehicles: e.engine.vehicleCount, speed: e.speed,
      area: e.engine.network.meta.area, source: e.engine.network.meta.source,
    }));
  }

  #createEntry(id, network, opts = {}) {
    const engine = new SimulationEngine(network, opts);
    const entry = {
      id, engine, network,
      speed: 1,
      scenario: 'normal',
      history: [], // { t, congestionIndex, vehicles, avgSpeed, throughputPerHour }
      _accum: 0,
      _lastBroadcast: 0,
      _lastSnapshotPersist: 0,
      _lastHistory: 0,
      _tick: null,
    };
    this.sims.set(id, entry);
    engine.start();
    this.#startLoop(entry);
    return entry;
  }

  /** Replace the default simulation's network with a freshly built one (real OSM or sample). */
  loadNetwork(network, { id = DEFAULT_ID, densityFactor } = {}) {
    const existing = this.sims.get(id);
    if (existing) { this.#stopLoop(existing); this.sims.delete(id); }
    const entry = this.#createEntry(id, network, { densityFactor: densityFactor ?? 0.6 });
    if (this.io) this.io.to(this.room(id)).emit('sim:network', network.toClientJSON());
    return entry;
  }

  #startLoop(entry) {
    const tickMs = 1000 / env.SIM_TICK_HZ;
    const broadcastInterval = 1 / env.SIM_BROADCAST_HZ; // sim-seconds? we broadcast on wall time
    let lastReal = Date.now();
    entry._tick = setInterval(() => {
      const now = Date.now();
      let dtReal = (now - lastReal) / 1000;
      lastReal = now;
      if (dtReal > 0.25) dtReal = 0.25; // avoid huge jumps after a stall
      const simDt = dtReal * entry.speed;

      entry.engine.advance(simDt);

      // broadcast at ~SIM_BROADCAST_HZ (wall-clock paced)
      entry._lastBroadcast += dtReal;
      if (entry._lastBroadcast >= 1 / env.SIM_BROADCAST_HZ) {
        entry._lastBroadcast = 0;
        this.#broadcast(entry);
      }

      // sample history every ~2 s of sim time (for analytics/prediction)
      if (entry.engine.time - entry._lastHistory >= 2) {
        entry._lastHistory = entry.engine.time;
        this.#recordHistory(entry);
      }
    }, tickMs);
    if (entry._tick.unref) entry._tick.unref();
  }

  #stopLoop(entry) {
    if (entry._tick) clearInterval(entry._tick);
    entry._tick = null;
  }

  #broadcast(entry) {
    if (!this.io) return;
    const snap = entry.engine.snapshot({ includeMetrics: true });
    snap.scenario = entry.scenario;
    snap.speed = entry.speed;
    this.io.to(this.room(entry.id)).emit('sim:snapshot', snap);
  }

  #recordHistory(entry) {
    const m = entry.engine.computeMetrics();
    entry.history.push({
      t: m.time,
      congestionIndex: m.congestionIndex,
      vehicles: m.vehicles,
      avgSpeed: m.avgSpeed,
      avgSpeedKmh: m.avgSpeedKmh,
      avgWaitSec: m.avgWaitSec,
      throughputPerHour: m.throughputPerHour,
      networkHealth: m.networkHealth,
      scenario: entry.scenario,
    });
    if (entry.history.length > 1800) entry.history.shift(); // ~1 hour of sim at 2s

    // persist a coarser snapshot to Mongo every ~10 s of sim time, if connected
    if (dbReady() && this.models?.TrafficSnapshot && m.time - entry._lastSnapshotPersist >= 10) {
      entry._lastSnapshotPersist = m.time;
      this.models.TrafficSnapshot.create({
        simId: entry.id, simTime: m.time, vehicles: m.vehicles, avgSpeed: m.avgSpeed,
        avgSpeedKmh: m.avgSpeedKmh, congestionIndex: m.congestionIndex, avgWaitSec: m.avgWaitSec,
        throughputPerHour: m.throughputPerHour, activeIncidents: m.activeIncidents,
        networkHealth: m.networkHealth, scenario: entry.scenario,
      }).catch(() => {});
    }
  }

  // ---- control delegation --------------------------------------------------

  control(id, action, payload = {}) {
    const entry = this.sims.get(id) || this.getDefault();
    const eng = entry.engine;
    switch (action) {
      case 'start': eng.start(); break;
      case 'pause': eng.pause(); break;
      case 'resume': eng.resume(); break;
      case 'reset': eng.reset(); entry.history = []; entry.scenario = 'normal'; break;
      case 'speed': entry.speed = Math.max(0.5, Math.min(4, +payload.speed || 1)); break;
      case 'density': eng.setDensity(+payload.factor); break;
      default: return { ok: false, error: `unknown action ${action}` };
    }
    this.#broadcast(entry);
    return { ok: true, state: { running: eng.running, speed: entry.speed, scenario: entry.scenario } };
  }

  persistAlertsFrom(entry) {
    if (!dbReady() || !this.models?.TrafficAlert) return;
    for (const inc of entry.engine.incidents.slice(0, 5)) {
      this.models.TrafficAlert.updateOne(
        { simId: entry.id, type: inc.type, simTime: inc.at, nodeId: inc.nodeId || null },
        { $setOnInsert: { severity: inc.severity, message: inc.message, status: 'active' } },
        { upsert: true },
      ).catch(() => {});
    }
  }
}

export const simManager = new SimulationManager();
export default simManager;
