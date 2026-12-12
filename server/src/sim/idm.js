/**
 * Intelligent Driver Model (IDM) — Treiber, Hennecke & Helbing (2000).
 *
 * A continuous, collision-free car-following model. Acceleration depends on the
 * current speed, the desired speed, and the gap + approach rate to the object
 * ahead (another vehicle, or a virtual obstacle such as a red-light stop line).
 * Queues, stop-and-go waves and congestion emerge naturally from it — we do not
 * script them.
 *
 *   a_free  = a x (1 - (v/v0)^delta)
 *   s_star  = s0 + max(0, v.T + v.dv / (2.sqrt(a.b)))
 *   a_idm   = a x (1 - (v/v0)^delta - (s_star / s)^2)
 *
 * where s = bumper-to-bumper gap, dv = v - v_leader (closing speed).
 */

export const DEFAULT_IDM = {
  a: 1.4, // max acceleration (m/s²)
  b: 2.2, // comfortable deceleration (m/s²)
  s0: 2.2, // minimum standstill gap (m)
  T: 1.4, // safe time headway (s)
  delta: 4,
  bEmergency: 7.0, // hard braking cap (m/s²)
};

/**
 * @param {number} v       current speed (m/s)
 * @param {number} v0      desired/free-flow speed (m/s)
 * @param {number|null} gap  bumper-to-bumper gap to the object ahead (m); null = open road
 * @param {number} leaderV  speed of the object ahead (m/s); 0 for a static obstacle
 * @param {object} p        IDM parameters
 * @returns {number} acceleration (m/s²), clamped to [-bEmergency, a]
 */
export function idmAcceleration(v, v0, gap, leaderV, p = DEFAULT_IDM) {
  v0 = Math.max(0.1, v0);
  const aFree = p.a * (1 - Math.pow(v / v0, p.delta));
  if (gap == null || gap === Infinity) {
    return clamp(aFree, p);
  }
  const s = Math.max(0.05, gap);
  const dv = v - leaderV; // positive when closing
  const sStar = p.s0 + Math.max(0, v * p.T + (v * dv) / (2 * Math.sqrt(p.a * p.b)));
  const interaction = Math.pow(sStar / s, 2);
  const a = p.a * (1 - Math.pow(v / v0, p.delta) - interaction);
  return clamp(a, p);
}

function clamp(a, p) {
  if (a < -p.bEmergency) return -p.bEmergency;
  if (a > p.a) return p.a;
  return a;
}

/**
 * Comfortable braking distance needed to stop from speed v at deceleration b.
 * Used for the yellow-light stop/go decision.
 */
export function stoppingDistance(v, b = DEFAULT_IDM.b) {
  return (v * v) / (2 * Math.max(0.1, b));
}
