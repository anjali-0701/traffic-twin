/**
 * Congestion prediction — transparent statistical forecasting over the recorded
 * metric history. No black-box "AI model" is claimed or trained: these are three
 * well-understood methods with stated assumptions. Predictions can be stored and
 * later compared against observations (see PredictionRecord) for honest evaluation.
 *
 *   - moving_average        : forecast = mean of the last N samples (flat)
 *   - exponential_smoothing : Holt's linear trend (level + trend)
 *   - linear_regression     : ordinary least squares on (t, value), extrapolated
 */

function series(history, metric) {
  return history.map((h) => ({ t: h.t, v: h[metric] })).filter((p) => Number.isFinite(p.v));
}

function stddev(values, mean) {
  if (values.length < 2) return 0;
  const s = values.reduce((a, v) => a + (v - mean) ** 2, 0) / (values.length - 1);
  return Math.sqrt(s);
}

function clamp01(v, metric) {
  if (metric === 'congestionIndex') return Math.max(0, Math.min(1, v));
  return Math.max(0, v);
}

export function forecast(history, { method = 'exponential_smoothing', metric = 'congestionIndex', horizonSec = 120, stepSec = 20 } = {}) {
  const s = series(history, metric);
  if (s.length < 4) {
    return { ok: false, error: 'not enough history to forecast (need >= 4 samples)', method, metric, samples: s.length };
  }
  const values = s.map((p) => p.v);
  const lastT = s[s.length - 1].t;
  const steps = Math.max(1, Math.round(horizonSec / stepSec));
  const points = [];

  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const sd = stddev(values, mean);
  const band = Math.max(sd, metric === 'congestionIndex' ? 0.03 : mean * 0.08);

  if (method === 'moving_average') {
    const n = Math.min(8, values.length);
    const ma = values.slice(-n).reduce((a, b) => a + b, 0) / n;
    for (let i = 1; i <= steps; i++) {
      points.push(mkPoint(i * stepSec, ma, band, metric));
    }
  } else if (method === 'linear_regression') {
    const xs = s.map((p) => p.t);
    const n = xs.length;
    const mx = xs.reduce((a, b) => a + b, 0) / n;
    const my = mean;
    let num = 0, den = 0;
    for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (values[i] - my); den += (xs[i] - mx) ** 2; }
    const slope = den === 0 ? 0 : num / den;
    const intercept = my - slope * mx;
    for (let i = 1; i <= steps; i++) {
      const t = lastT + i * stepSec;
      points.push(mkPoint(i * stepSec, intercept + slope * t, band * (1 + i * 0.1), metric));
    }
  } else { // exponential_smoothing (Holt linear)
    const alpha = 0.4, beta = 0.2;
    let level = values[0];
    let trend = values[1] - values[0];
    for (let i = 1; i < values.length; i++) {
      const prevLevel = level;
      level = alpha * values[i] + (1 - alpha) * (level + trend);
      trend = beta * (level - prevLevel) + (1 - beta) * trend;
    }
    for (let i = 1; i <= steps; i++) {
      points.push(mkPoint(i * stepSec, level + i * trend, band * (1 + i * 0.08), metric));
    }
  }

  // identify a likely peak within the horizon
  let peak = points[0];
  for (const p of points) if (p.value > peak.value) peak = p;

  return {
    ok: true,
    method, metric, horizonSec, stepSec,
    madeAtSimTime: lastT,
    historySamples: s.length,
    points,
    expectedPeak: { offsetSec: peak.offsetSec, value: peak.value },
    methodology: methodologyText(method),
  };
}

function mkPoint(offsetSec, value, band, metric) {
  const v = clamp01(value, metric);
  return {
    offsetSec,
    value: +v.toFixed(4),
    lower: +clamp01(v - band, metric).toFixed(4),
    upper: +clamp01(v + band, metric).toFixed(4),
  };
}

function methodologyText(method) {
  switch (method) {
    case 'moving_average': return 'Mean of the last up-to-8 samples; flat forecast. Uncertainty band = sample std-dev.';
    case 'linear_regression': return 'Ordinary least squares on (time, value), extrapolated; band widens with horizon.';
    default: return "Holt's linear exponential smoothing (level + trend, alpha=0.4, beta=0.2); band widens with horizon.";
  }
}

/** Evaluate a stored forecast against observed history (MAE / RMSE). */
export function evaluate(points, observed) {
  const byOffset = new Map(observed.map((o) => [o.offsetSec, o.value]));
  let n = 0, sae = 0, sse = 0;
  for (const p of points) {
    if (!byOffset.has(p.offsetSec)) continue;
    const err = p.value - byOffset.get(p.offsetSec);
    sae += Math.abs(err); sse += err * err; n++;
  }
  if (n === 0) return null;
  return { mae: +(sae / n).toFixed(4), rmse: +Math.sqrt(sse / n).toFixed(4), n };
}
