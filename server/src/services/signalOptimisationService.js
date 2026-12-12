/**
 * Adaptive signal optimisation (simplified Webster-style allocation).
 *
 * For a signalized intersection we measure current demand per phase (queue length
 * + approaching vehicle count on that phase's links), then reallocate the green
 * budget across phases in proportion to demand, subject to min/max green. The new
 * timings are ACTUALLY APPLIED to the live SignalController, so the effect emerges
 * in the simulation. Original timings can be restored.
 *
 * Reference: Webster's method — split green in proportion to the critical flow
 * ratio of each phase. We use observed queue+flow as a proxy for flow ratio.
 */

const MIN_GREEN = 8;
const MAX_GREEN = 45;
const LOST_TIME_PER_PHASE = 4; // yellow + all-red overhead

function phaseDemand(engine, sig, phaseLinks) {
  let queue = 0, count = 0;
  for (const linkId of phaseLinks) {
    const link = engine.network.links.get(linkId);
    for (const v of engine.vehicles.values()) {
      if (v.link !== linkId) continue;
      count++;
      if (v.speed < 2 && link && v.s > link.length - 60) queue++;
    }
  }
  return { queue, count, demand: queue * 2 + count + 0.1 };
}

export function optimiseSignal(engine, nodeId) {
  const sig = engine.signals.get(nodeId);
  if (!sig) return { ok: false, error: `no signal at ${nodeId}` };

  const before = {
    greenDurations: [...sig.greenDurations],
    cycleLength: +sig.cycleLength().toFixed(1),
    phases: sig.phases.map((p, i) => ({ index: i, links: p, ...phaseDemand(engine, sig, p) })),
  };

  const demands = before.phases.map((p) => p.demand);
  const totalDemand = demands.reduce((a, b) => a + b, 0);

  // keep roughly the same cycle length, re-split the effective green budget
  const effectiveGreen = Math.max(
    sig.phases.length * MIN_GREEN,
    before.cycleLength - sig.phases.length * LOST_TIME_PER_PHASE,
  );
  let proposed = demands.map((d) =>
    Math.round(Math.max(MIN_GREEN, Math.min(MAX_GREEN, (d / totalDemand) * effectiveGreen))));

  sig.setGreenDurations(proposed);
  proposed = [...sig.greenDurations]; // after clamping inside the controller

  const after = {
    greenDurations: proposed,
    cycleLength: +sig.cycleLength().toFixed(1),
  };

  // estimated delay change: delay ~ proportional to (demand / green). Compare the
  // sum of per-phase (demand/green) before vs after as a transparent proxy index.
  const delayIndex = (greens) => before.phases.reduce(
    (s, p, i) => s + p.demand / Math.max(1, greens[i]), 0);
  const beforeDelay = delayIndex(before.greenDurations);
  const afterDelay = delayIndex(proposed);
  const improvementPct = beforeDelay > 0
    ? +(((beforeDelay - afterDelay) / beforeDelay) * 100).toFixed(1)
    : 0;

  return {
    ok: true,
    nodeId,
    before,
    after,
    estimatedDelayReductionPct: improvementPct,
    note: 'Green split reallocated by observed demand (Webster-style) and applied live. '
      + 'Delay figures are a transparent proxy index; run the before/after comparison to measure real queue & wait changes.',
  };
}

export function restoreSignal(engine, nodeId) {
  const sig = engine.signals.get(nodeId);
  if (!sig) return { ok: false, error: `no signal at ${nodeId}` };
  sig.restoreDefaults();
  return { ok: true, nodeId, greenDurations: [...sig.greenDurations] };
}
