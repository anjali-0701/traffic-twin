/**
 * comparisonService.js
 * -----------------------------------------------------------------------------
 * Runs a fair "before vs after" experiment entirely on the server (headless).
 *
 * Fairness is guaranteed by giving BOTH runs the exact same traffic demand:
 * one spawn schedule (who enters, where and when) is generated once and fed to
 * two identical engines. The only difference between them is the signal policy:
 *   - BEFORE: fixed-time signals (manual)
 *   - AFTER : demand-responsive signals (smart)
 *
 * Each run warms up (to fill the roads) and is then measured over a window.
 * We average the key metrics across the window and report the change.
 */

import { Engine } from '../simulation/engine/engine.js';
import { buildNetwork } from '../simulation/network.js';
import { createRng } from '../simulation/rng.js';
import { VOLUME_PRESETS } from '../simulation/constants.js';
import { pickVehicleType } from '../simulation/vehicles/vehicle.js';

const DT = 0.1; // fixed step for determinism

/** Build a shared spawn schedule: [{ t, entryEdgeId, type }], time-ordered. */
function buildSchedule(seed, volumeKey, totalSeconds) {
  const net = buildNetwork(seed);
  const rng = createRng(seed * 7919 + 13); // its own stream, independent of engines
  const preset = VOLUME_PRESETS[volumeKey];
  const entryEdges = net.edges.filter((e) => {
    const from = net._getNode(...e.from.split('_').slice(1).map(Number));
    return from.boundary;
  });

  const schedule = [];
  let acc = 0;
  for (let t = 0; t < totalSeconds; t += DT) {
    acc += preset.spawnPerSec * DT;
    while (acc >= 1) {
      acc -= 1;
      schedule.push({
        t,
        entryEdgeId: rng.pick(entryEdges).id,
        type: pickVehicleType(rng),
      });
    }
  }
  return schedule;
}

/** Run one engine against the schedule and average metrics over the window. */
function runScenario(seed, volumeKey, signalMode, schedule, warmup, measure) {
  const engine = new Engine({ seed, volume: volumeKey, signalMode });
  engine.autoSpawn = false;
  engine.start();

  let si = 0;
  const total = warmup + measure;
  const acc = { wait: 0, queue: 0, speed: 0, throughput: 0, congestion: 0, efficiency: 0 };
  let samples = 0;

  for (let t = 0; t < total; t += DT) {
    while (si < schedule.length && schedule[si].t <= t) {
      engine.scheduleSpawn(schedule[si].entryEdgeId, schedule[si].type);
      si += 1;
    }
    engine.step(DT);

    if (t >= warmup) {
      const m = engine.metrics;
      acc.wait += m.avgWaitSec;
      acc.queue += m.avgQueue;
      acc.speed += m.avgSpeedKmh;
      acc.throughput += m.throughputPerMin;
      acc.congestion += m.congestionIndex;
      acc.efficiency += m.efficiency;
      samples += 1;
    }
  }

  const avg = (x) => +(x / Math.max(1, samples)).toFixed(2);
  return {
    avgWaitSec: avg(acc.wait),
    avgQueue: avg(acc.queue),
    avgSpeedKmh: avg(acc.speed),
    throughputPerMin: avg(acc.throughput),
    congestionIndex: avg(acc.congestion),
    efficiency: avg(acc.efficiency),
  };
}

/**
 * Compare fixed-time vs smart signals.
 * @returns { config, before, after, metrics[] }  where each metric row carries
 *          before/after values, a percent change and whether it improved.
 */
export function runComparison({ seed = 7, volume = 'medium', warmupSec = 60, measureSec = 120 } = {}) {
  const schedule = buildSchedule(seed, volume, warmupSec + measureSec);
  const before = runScenario(seed, volume, 'manual', schedule, warmupSec, measureSec);
  const after = runScenario(seed, volume, 'smart', schedule, warmupSec, measureSec);

  // For each metric: direction tells us whether higher or lower is "better".
  const defs = [
    { key: 'avgWaitSec', label: 'Average waiting time', unit: 's', better: 'lower' },
    { key: 'avgQueue', label: 'Average queue length', unit: 'veh', better: 'lower' },
    { key: 'congestionIndex', label: 'Congestion index', unit: '', better: 'lower' },
    { key: 'avgSpeedKmh', label: 'Average speed', unit: 'km/h', better: 'higher' },
    { key: 'throughputPerMin', label: 'Throughput', unit: '/min', better: 'higher' },
    { key: 'efficiency', label: 'Network efficiency', unit: '', better: 'higher' },
  ];

  const metrics = defs.map((d) => {
    const b = before[d.key];
    const a = after[d.key];
    const changePct = b === 0 ? 0 : +(((a - b) / Math.abs(b)) * 100).toFixed(1);
    const improved = d.better === 'lower' ? a < b : a > b;
    return { ...d, before: b, after: a, changePct, improved };
  });

  return {
    config: { seed, volume, warmupSec, measureSec },
    before,
    after,
    metrics,
    generatedAt: new Date().toISOString(),
  };
}
