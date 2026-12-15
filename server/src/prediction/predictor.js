/**
 * predictor.js
 * -----------------------------------------------------------------------------
 * A simple, explainable short-horizon traffic forecast.
 *
 * Methodology (stated plainly so it can never be mistaken for a trained AI):
 *   1. Take the recent history of the congestion index.
 *   2. Fit a straight line (least-squares linear regression) to the last ~60
 *      samples — this gives the current TREND (rising or falling congestion).
 *   3. Extrapolate that trend forward by 5, 10 and 15 minutes.
 *   4. Clamp results to the valid 0–100 range.
 *
 * This is a trend-extrapolation baseline, not a real-world forecast. It only
 * reflects where the *simulation* seems to be heading based on its own history.
 */

/** Least-squares slope & intercept of y over x. */
function linearFit(points) {
  const n = points.length;
  if (n < 2) return { slope: 0, intercept: points[0]?.y ?? 0 };
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (const p of points) {
    sx += p.x; sy += p.y; sxx += p.x * p.x; sxy += p.x * p.y;
  }
  const denom = n * sxx - sx * sx;
  if (denom === 0) return { slope: 0, intercept: sy / n };
  const slope = (n * sxy - sx * sy) / denom;
  const intercept = (sy - slope * sx) / n;
  return { slope, intercept };
}

const TREND_HORIZON = 120; // seconds of trend we trust
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * @param {Array} history  engine.history records ({t, congestion, vehicles,...})
 * @param {Array} nodeQueues  engine.nodeQueues() output (for at-risk ranking)
 */
export function predict(history, nodeQueues = []) {
  const recent = history.slice(-60);
  const horizons = [
    { label: 'Next 5 min', seconds: 300 },
    { label: 'Next 10 min', seconds: 600 },
    { label: 'Next 15 min', seconds: 900 },
  ];

  if (recent.length < 4) {
    return {
      method:
        'Linear trend of the congestion index over recent history. Not enough ' +
        'data yet — run the simulation for a little longer.',
      ready: false,
      lastCongestion: recent.at(-1)?.congestion ?? 0,
      forecasts: horizons.map((h) => ({ ...h, congestion: null, level: 'Unknown' })),
      atRisk: [],
    };
  }

  const t0 = recent[0].t;
  const congFit = linearFit(recent.map((r) => ({ x: r.t - t0, y: r.congestion })));
  const vehFit = linearFit(recent.map((r) => ({ x: r.t - t0, y: r.vehicles })));
  const lastT = recent.at(-1).t - t0;
  const lastCong = recent.at(-1).congestion;
  // The simulation has a bounded number of vehicles, so cap the extrapolation
  // instead of letting a steep warm-up trend predict impossible counts.
  const vehCeiling = Math.round(Math.max(...recent.map((r) => r.vehicles)) * 1.3 + 10);

  const levelFor = (c) =>
    c >= 75 ? 'Severe' : c >= 55 ? 'Heavy' : c >= 35 ? 'Moderate' : c >= 18 ? 'Light' : 'Free flow';

  const forecasts = horizons.map((h) => {
    // Damped trend: a straight line rarely continues for 15 minutes, so the
    // slope is only applied for the first TREND_HORIZON seconds, then held.
    const x = lastT + Math.min(h.seconds, TREND_HORIZON);
    const congestion = Math.round(clamp(congFit.intercept + congFit.slope * x, 0, 100));
    const vehicles = clamp(Math.round(vehFit.intercept + vehFit.slope * x), 0, vehCeiling);
    return { ...h, congestion, vehicles, level: levelFor(congestion) };
  });

  const trend =
    congFit.slope > 0.03 ? 'rising' : congFit.slope < -0.03 ? 'easing' : 'steady';

  const atRisk = [...nodeQueues]
    .filter((q) => q.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)
    .map((q) => ({ nodeId: q.nodeId, queue: q.total }));

  return {
    ready: true,
    method:
      'Least-squares linear trend of the congestion index over the last ' +
      `${recent.length} samples, projected forward with damping (the trend is applied for at most ${TREND_HORIZON}s, then held, because trends rarely last). Trend is ${trend}.`,
    trend,
    lastCongestion: lastCong,
    forecasts,
    atRisk,
  };
}
