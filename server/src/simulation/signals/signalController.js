/**
 * signalController.js
 * -----------------------------------------------------------------------------
 * Traffic-signal logic for every intersection.
 *
 * Each intersection alternates green between two axes:
 *   - NS  (North–South) serves the VERTICAL roads   (edge.axis === 'V')
 *   - EW  (East–West)   serves the HORIZONTAL roads  (edge.axis === 'H')
 *
 * The phase cycle for the active axis is:   green -> yellow -> all-red -> switch
 *
 * Two modes:
 *   - 'manual': fixed green times (the baseline / user-controlled timings)
 *   - 'smart' : green time is recomputed from live queue demand each time an
 *               axis turns green (see optimization/optimizer.js)
 */

import { SIGNAL } from '../constants.js';
import { allocateGreen } from '../../optimization/optimizer.js';

export class SignalController {
  /**
   * @param {object} network   result of buildNetwork()
   * @param {object} rng        seeded RNG (so phases start de-synchronised but repeatably)
   */
  constructor(network, rng) {
    this.network = network;
    this.mode = 'manual';
    this.signals = new Map(); // nodeId -> signal state

    network.nodes.forEach((node) => {
      // Stagger the starting phase a little so the whole grid doesn't switch
      // in lock-step. Deterministic because the RNG is seeded.
      const startAxis = rng.next() > 0.5 ? 'NS' : 'EW';
      this.signals.set(node.id, {
        nodeId: node.id,
        activeAxis: startAxis,
        sub: 'green', // 'green' | 'yellow' | 'allred'
        greenElapsed: 0, // seconds spent in the current green (for smart control)
        timer: SIGNAL.DEFAULT_GREEN * rng.range(0.4, 1),
        green: { NS: SIGNAL.DEFAULT_GREEN, EW: SIGNAL.DEFAULT_GREEN },
        lastReason: 'Fixed-time plan (manual mode).',
      });
    });
  }

  setMode(mode) {
    if (mode === 'manual' || mode === 'smart') this.mode = mode;
  }

  /** Manually set green times for one intersection (used by Signal Control UI). */
  setTiming(nodeId, { NS, EW } = {}) {
    const s = this.signals.get(nodeId);
    if (!s) return;
    const clamp = (v) =>
      Math.max(SIGNAL.MIN_GREEN, Math.min(SIGNAL.MAX_GREEN, Math.round(v)));
    if (Number.isFinite(NS)) s.green.NS = clamp(NS);
    if (Number.isFinite(EW)) s.green.EW = clamp(EW);
    s.lastReason = `Manual timing set: NS ${s.green.NS}s / EW ${s.green.EW}s.`;
  }

  /**
   * Return the light state ('green' | 'yellow' | 'red') for an approach on a
   * given axis at a node. Vehicles use this to decide whether to stop.
   */
  stateFor(nodeId, axisLetter) {
    const s = this.signals.get(nodeId);
    if (!s) return 'green';
    const axis = axisLetter === 'V' ? 'NS' : 'EW';
    if (s.sub === 'allred') return 'red';
    if (axis !== s.activeAxis) return 'red';
    return s.sub; // 'green' or 'yellow' on the active axis
  }

  /**
   * Advance every signal by dt seconds.
   * @param {(nodeId:string)=>{ns:number,ew:number}} queueProvider
   *        supplies current queue counts per axis, used by smart mode.
   */
  update(dt, queueProvider) {
    const smart = this.mode === 'smart' && !!queueProvider;
    this.signals.forEach((s) => {
      if (s.sub === 'green') s.greenElapsed += dt;
      s.timer -= dt;

      // Smart "gap-out": if the green axis has emptied but cross traffic is
      // waiting, end the green early (after the minimum) instead of wasting it.
      if (smart && s.sub === 'green' && s.timer > 0 && s.greenElapsed >= SIGNAL.MIN_GREEN) {
        const d = queueProvider(s.nodeId);
        const thisD = s.activeAxis === 'NS' ? d.ns : d.ew;
        const otherD = s.activeAxis === 'NS' ? d.ew : d.ns;
        if (thisD === 0 && otherD > 0) {
          s.timer = 0;
          s.lastReason = `[Smart] ${s.activeAxis} queue cleared — switching early to serve waiting traffic.`;
        }
      }

      if (s.timer > 0) return;

      if (s.sub === 'green') {
        // Smart "green extension": never switch green onto an empty approach —
        // hold the current green while no one is waiting on the other axis.
        if (smart && s.greenElapsed < SIGNAL.MAX_GREEN) {
          const d = queueProvider(s.nodeId);
          const otherD = s.activeAxis === 'NS' ? d.ew : d.ns;
          if (otherD === 0) {
            s.timer = Math.min(3, SIGNAL.MAX_GREEN - s.greenElapsed);
            s.lastReason = `[Smart] No cross traffic waiting — holding ${s.activeAxis} green.`;
            return;
          }
        }
        s.sub = 'yellow';
        s.timer = SIGNAL.YELLOW;
      } else if (s.sub === 'yellow') {
        s.sub = 'allred';
        s.timer = SIGNAL.ALL_RED;
      } else {
        // all-red finished -> switch to the other axis and start its green
        s.activeAxis = s.activeAxis === 'NS' ? 'EW' : 'NS';
        s.sub = 'green';
        s.greenElapsed = 0;
        s.timer = this._greenTimeFor(s, queueProvider);
      }
    });
  }

  _greenTimeFor(s, queueProvider) {
    if (this.mode === 'smart' && queueProvider) {
      const { ns, ew } = queueProvider(s.nodeId);
      const { green, reason } = allocateGreen(s.activeAxis, ns, ew);
      s.lastReason = `[Smart] ${reason}`;
      s.green[s.activeAxis] = green;
      return green;
    }
    s.lastReason = `[Manual] ${s.activeAxis} green held at ${s.green[s.activeAxis]}s.`;
    return s.green[s.activeAxis];
  }

  /** Serialisable signal states for streaming to the client. */
  snapshot() {
    const out = [];
    this.network.nodes.forEach((node) => {
      const s = this.signals.get(node.id);
      out.push({
        nodeId: node.id,
        x: node.x,
        z: node.z,
        activeAxis: s.activeAxis,
        ns: this.stateFor(node.id, 'V'),
        ew: this.stateFor(node.id, 'H'),
        timer: Math.max(0, +s.timer.toFixed(1)),
        green: { ...s.green },
        reason: s.lastReason,
      });
    });
    return out;
  }
}
