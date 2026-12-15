/**
 * simulationService.js
 * -----------------------------------------------------------------------------
 * Owns the single live simulation engine and drives it in real time.
 *
 * Responsibilities:
 *   - run the engine loop at SIM_TICK_HZ and broadcast each snapshot via sockets
 *   - expose control methods used by both REST controllers and socket handlers
 *   - persist a lightweight metric snapshot occasionally (never every frame)
 *
 * There is ONE engine instance, so the map, dashboard, analytics, incidents and
 * signal screens are all views of the same underlying state.
 */

import { Engine } from '../simulation/engine/engine.js';
import { serializeNetwork } from '../simulation/network.js';
import { predict } from '../prediction/predictor.js';
import { persistence } from './persistenceService.js';
import { config } from '../config/env.js';

class SimulationService {
  constructor() {
    this.engine = new Engine({ seed: 7, volume: 'medium', signalMode: 'manual' });
    this.io = null;
    this.timer = null;
    this.lastTickMs = Date.now();
    this.lastPersistSim = 0;
  }

  // ── Loop ────────────────────────────────────────────────────────────────
  attach(io) {
    this.io = io;
    const intervalMs = Math.round(1000 / config.simTickHz);
    this.lastTickMs = Date.now();
    this.timer = setInterval(() => this._tick(), intervalMs);
  }

  _tick() {
    const now = Date.now();
    const realDt = (now - this.lastTickMs) / 1000;
    this.lastTickMs = now;

    this.engine.step(realDt);

    if (this.io) this.io.emit('sim:snapshot', this.engine.snapshot());
    this._maybePersist();
  }

  _maybePersist() {
    if (!this.engine.running) return;
    if (this.engine.simTime - this.lastPersistSim < 10) return;
    this.lastPersistSim = this.engine.simTime;
    const m = this.engine.metrics;
    persistence
      .saveSnapshot({
        simTime: +this.engine.simTime.toFixed(1),
        vehicles: m.vehicleCount,
        avgSpeedKmh: m.avgSpeedKmh,
        congestionIndex: m.congestionIndex,
        avgWaitSec: m.avgWaitSec,
        avgQueue: m.avgQueue,
        efficiency: m.efficiency,
        throughputPerMin: m.throughputPerMin,
      })
      .catch(() => {}); // persistence is best-effort; never break the loop
  }

  // ── Static data ──────────────────────────────────────────────────────────
  getNetwork() {
    return serializeNetwork(this.engine.network);
  }

  // ── Reads ──────────────────────────────────────────────────────────────
  getSnapshot() {
    return this.engine.snapshot();
  }
  getHistory() {
    return this.engine.history;
  }
  getMetrics() {
    return this.engine.metrics;
  }
  getPrediction() {
    return predict(this.engine.history, this.engine.nodeQueues());
  }
  getSignals() {
    return { mode: this.engine.signalMode, signals: this.engine.signals.snapshot() };
  }
  getIncidents() {
    return this.engine.incidents.snapshot(this.engine.simTime);
  }

  // ── Controls (return a small ack the caller can relay) ──────────────────
  start() { this.engine.start(); return this._state(); }
  pause() { this.engine.pause(); return this._state(); }
  resume() { this.engine.resume(); return this._state(); }
  reset(opts) { this.engine.reset(opts); return this._state(); }
  setSpeed(mult) { this.engine.setSpeed(mult); return this._state(); }
  setVolume(key) { this.engine.setVolume(key); return this._state(); }
  setSignalMode(mode) { this.engine.setSignalMode(mode); return this._state(); }
  setTiming(nodeId, timings) { this.engine.setTiming(nodeId, timings); return this.getSignals(); }

  addIncident(spec) {
    const inc = this.engine.addIncident(spec);
    persistence
      .logIncident({
        incidentId: inc.id,
        type: inc.type,
        label: inc.label,
        severity: inc.severity,
        edgeId: inc.edgeId,
        simTimeCreated: inc.createdAt,
      })
      .catch(() => {});
    return inc;
  }
  removeIncident(id) { return this.engine.removeIncident(id); }

  _state() {
    return {
      running: this.engine.running,
      speed: this.engine.speed,
      volume: this.engine.volumeKey,
      signalMode: this.engine.signalMode,
      simTime: +this.engine.simTime.toFixed(1),
    };
  }
}

// Export a singleton — the whole app shares one engine.
export const simulationService = new SimulationService();
