/**
 * SignalController — a fixed-time, conflict-aware traffic signal for one
 * signalized intersection.
 *
 * Incoming links are grouped into non-conflicting PHASES by approach bearing:
 * opposite / parallel approaches (whose bearings differ by ~0° or ~180°) share a
 * phase, while crossing approaches are separated into different phases. This
 * prevents the primary cross-traffic conflict (a green given to two crossing
 * streams at once). It is a simplification — it does not model protected left
 * turns — and that limitation is documented.
 *
 * Each phase runs: GREEN (durations[i]) → YELLOW (yellow) → ALL-RED (allRed) →
 * next phase. Modes: 'fixed' (normal), 'failed' (malfunction → all-red stop, a
 * safe fallback), 'preempt' (emergency vehicle forces one phase green).
 */

const TWO_PI = Math.PI * 2;

function arrivalBearing(link) {
  const pts = link.points;
  const a = pts[pts.length - 2];
  const b = pts[pts.length - 1];
  return Math.atan2(b.y - a.y, b.x - a.x);
}

/** Smallest absolute difference of two angles folded onto [0, π) (undirected axis). */
function axisDiff(a, b) {
  let d = Math.abs(a - b) % Math.PI;
  if (d > Math.PI / 2) d = Math.PI - d;
  return d;
}

export class SignalController {
  /**
   * @param {string} nodeId
   * @param {Array} incomingLinks  link objects arriving at this node
   * @param {object} cfg  { green, yellow, allRed } seconds
   */
  constructor(nodeId, incomingLinks, cfg = {}) {
    this.nodeId = nodeId;
    this.yellow = cfg.yellow ?? 3;
    this.allRed = cfg.allRed ?? 1.5;
    this.mode = 'fixed';
    this.preemptLinkIds = null;

    this.phases = SignalController.#buildPhases(incomingLinks);
    const defGreen = cfg.green ?? 18;
    this.greenDurations = this.phases.map(() => defGreen);
    this.defaultGreenDurations = [...this.greenDurations];

    this.phaseIndex = 0;
    this.sub = 'green'; // 'green' | 'yellow' | 'allRed'
    this.timer = 0;
    this._state = new Map(); // linkId -> 'green'|'yellow'|'red'
    this.#recomputeState();
  }

  static #buildPhases(incomingLinks) {
    if (incomingLinks.length === 0) return [[]];
    const links = incomingLinks.map((l) => ({ id: l.id, bearing: arrivalBearing(l) }));
    // Seed with the first approach axis; a second axis is whichever approach is
    // most perpendicular to the seed. Assign every approach to the nearer axis.
    const axisA = links[0].bearing;
    let axisB = null;
    let maxPerp = -1;
    for (const l of links) {
      const perp = Math.abs(axisDiff(l.bearing, axisA) - Math.PI / 2);
      const perpness = Math.PI / 2 - perp; // larger when closer to perpendicular
      if (perpness > maxPerp && axisDiff(l.bearing, axisA) > Math.PI / 6) {
        maxPerp = perpness;
        axisB = l.bearing;
      }
    }
    if (axisB == null) return [links.map((l) => l.id)]; // all parallel → single phase
    const pA = [], pB = [];
    for (const l of links) {
      (axisDiff(l.bearing, axisA) <= axisDiff(l.bearing, axisB) ? pA : pB).push(l.id);
    }
    const phases = [pA, pB].filter((p) => p.length);
    return phases.length ? phases : [links.map((l) => l.id)];
  }

  get phaseCount() {
    return this.phases.length;
  }

  cycleLength() {
    return this.greenDurations.reduce((s, g) => s + g + this.yellow + this.allRed, 0);
  }

  setGreenDurations(durations) {
    if (Array.isArray(durations) && durations.length === this.phases.length) {
      this.greenDurations = durations.map((d) => Math.max(4, Math.min(120, d)));
    }
  }

  restoreDefaults() {
    this.greenDurations = [...this.defaultGreenDurations];
  }

  setMode(mode) {
    this.mode = mode;
    if (mode !== 'preempt') this.preemptLinkIds = null;
    this.#recomputeState();
  }

  /** Force the phase that serves the given link to green (emergency preemption). */
  preempt(linkId) {
    const idx = this.phases.findIndex((p) => p.includes(linkId));
    if (idx >= 0) {
      this.mode = 'preempt';
      this.preemptLinkIds = this.phases[idx];
      this.phaseIndex = idx;
      this.sub = 'green';
      this.timer = 0;
      this.#recomputeState();
    }
  }

  clearPreempt() {
    if (this.mode === 'preempt') {
      this.mode = 'fixed';
      this.preemptLinkIds = null;
      this.timer = 0;
      this.#recomputeState();
    }
  }

  update(dt) {
    if (this.mode === 'failed' || this.mode === 'preempt') return; // held state
    this.timer += dt;
    let dur;
    if (this.sub === 'green') dur = this.greenDurations[this.phaseIndex];
    else if (this.sub === 'yellow') dur = this.yellow;
    else dur = this.allRed;

    if (this.timer >= dur) {
      this.timer = 0;
      if (this.sub === 'green') this.sub = 'yellow';
      else if (this.sub === 'yellow') this.sub = 'allRed';
      else {
        this.sub = 'green';
        this.phaseIndex = (this.phaseIndex + 1) % this.phases.length;
      }
      this.#recomputeState();
    }
  }

  #recomputeState() {
    this._state.clear();
    if (this.mode === 'failed') {
      for (const p of this.phases) for (const id of p) this._state.set(id, 'red');
      return;
    }
    if (this.mode === 'preempt') {
      for (const p of this.phases) for (const id of p) this._state.set(id, 'red');
      for (const id of this.preemptLinkIds || []) this._state.set(id, 'green');
      return;
    }
    for (let i = 0; i < this.phases.length; i++) {
      for (const id of this.phases[i]) {
        if (i !== this.phaseIndex) this._state.set(id, 'red');
        else this._state.set(id, this.sub === 'allRed' ? 'red' : this.sub);
      }
    }
  }

  stateFor(linkId) {
    return this._state.get(linkId) || 'green'; // links not controlled → always go
  }

  snapshot() {
    return {
      nodeId: this.nodeId,
      mode: this.mode,
      phaseIndex: this.phaseIndex,
      sub: this.sub,
      phases: this.phases,
      greenDurations: this.greenDurations,
      cycleLength: +this.cycleLength().toFixed(1),
      states: Object.fromEntries(this._state),
    };
  }
}

export default SignalController;
