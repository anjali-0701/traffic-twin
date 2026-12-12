/**
 * Analytics — derives time-bucketed trends, distributions and comparisons from the
 * recorded simulation history and live state. Every figure traces back to real
 * simulation measurements (entry.history + engine metrics); none are invented.
 */

function bucketSeries(history, buckets = 24) {
  if (history.length === 0) return [];
  const t0 = history[0].t;
  const t1 = history[history.length - 1].t;
  const span = Math.max(1, t1 - t0);
  const width = span / buckets;
  const out = Array.from({ length: buckets }, (_, i) => ({
    bucket: i, tStart: +(t0 + i * width).toFixed(0),
    n: 0, vehicles: 0, avgSpeedKmh: 0, congestionIndex: 0, avgWaitSec: 0, throughputPerHour: 0,
  }));
  for (const h of history) {
    let bi = Math.floor((h.t - t0) / width);
    if (bi >= buckets) bi = buckets - 1;
    const b = out[bi];
    b.n++; b.vehicles += h.vehicles; b.avgSpeedKmh += h.avgSpeedKmh;
    b.congestionIndex += h.congestionIndex; b.avgWaitSec += h.avgWaitSec;
    b.throughputPerHour += h.throughputPerHour;
  }
  for (const b of out) {
    if (b.n) {
      b.vehicles = +(b.vehicles / b.n).toFixed(1);
      b.avgSpeedKmh = +(b.avgSpeedKmh / b.n).toFixed(1);
      b.congestionIndex = +(b.congestionIndex / b.n).toFixed(3);
      b.avgWaitSec = +(b.avgWaitSec / b.n).toFixed(1);
      b.throughputPerHour = Math.round(b.throughputPerHour / b.n);
    }
  }
  return out;
}

export function buildAnalytics(entry, { buckets = 24 } = {}) {
  const engine = entry.engine;
  const metrics = engine.computeMetrics();
  const trend = bucketSeries(entry.history, buckets);

  // top congested links
  const links = Object.entries(metrics.linkStats)
    .map(([id, s]) => ({ id, name: engine.network.links.get(id)?.name || id, ...s }))
    .filter((l) => l.count > 0)
    .sort((a, b) => a.speedRatio - b.speedRatio)
    .slice(0, 10);

  // scenario comparison (averages grouped by scenario label seen in history)
  const byScenario = {};
  for (const h of entry.history) {
    const k = h.scenario || 'normal';
    (byScenario[k] ||= []).push(h);
  }
  const scenarioComparison = Object.entries(byScenario).map(([scenario, arr]) => {
    const avg = (f) => +(arr.reduce((s, x) => s + x[f], 0) / arr.length).toFixed(2);
    return {
      scenario, samples: arr.length,
      avgSpeedKmh: avg('avgSpeedKmh'), congestionIndex: avg('congestionIndex'),
      avgWaitSec: avg('avgWaitSec'), throughputPerHour: Math.round(avg('throughputPerHour')),
    };
  });

  // peak window
  let peak = null;
  for (const b of trend) if (b.n && (!peak || b.congestionIndex > peak.congestionIndex)) peak = b;

  return {
    current: metrics,
    vehicleDistribution: engine.vehicleTypeDistribution(),
    trend,
    topCongestedLinks: links,
    scenarioComparison,
    peakWindow: peak,
    source: engine.network.meta.source,
    area: engine.network.meta.area,
  };
}

/** Flatten the history into CSV text for export. */
export function historyToCSV(history) {
  const headers = ['simTime', 'vehicles', 'avgSpeedKmh', 'congestionIndex', 'avgWaitSec', 'throughputPerHour', 'networkHealth', 'scenario'];
  const rows = history.map((h) => [
    h.t, h.vehicles, h.avgSpeedKmh, h.congestionIndex, h.avgWaitSec, h.throughputPerHour, h.networkHealth, h.scenario,
  ].join(','));
  return [headers.join(','), ...rows].join('\n');
}
