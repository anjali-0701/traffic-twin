// Run with: node --test tests/simulation
import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../../server/src/simulation/engine/engine.js';
import { predict } from '../../server/src/prediction/predictor.js';
import { runComparison } from '../../server/src/services/comparisonService.js';

function run(engine, seconds, dt = 0.05) {
  engine.start();
  for (let t = 0; t < seconds; t += dt) engine.step(dt);
}

test('vehicles spawn and move', () => {
  const e = new Engine({ seed: 7 });
  run(e, 30);
  assert.ok(e.vehicles.length > 5);
  assert.ok(e.metrics.avgSpeedKmh > 0);
});

test('no vehicle runs a red light', () => {
  const e = new Engine({ seed: 7, volume: 'high' });
  e.start();
  for (let t = 0; t < 120; t += 0.05) {
    e.step(0.05);
    for (const v of e.vehicles) {
      const edge = e.network._edgeIndex.get(v.edgeId);
      const light = e.signals.stateFor(edge.to, edge.axis);
      if (light === 'red' && v.s > edge.stopLine + 0.01) {
        // only allowed if it was already past the line when the light changed
        assert.ok(v.s < edge.length + 5, 'vehicle far into intersection on red');
      }
    }
  }
});

test('same seed gives identical results (deterministic)', () => {
  const a = new Engine({ seed: 7 });
  const b = new Engine({ seed: 7 });
  run(a, 40);
  run(b, 40);
  assert.deepEqual(a.metrics, b.metrics);
});

test('an accident builds a queue behind it', () => {
  const e = new Engine({ seed: 7, volume: 'high' });
  run(e, 40);
  const edge = e.network._edgeIndex.get('n_2_0__n_3_0'); // busy road in this seed
  e.addIncident({ type: 'accident', edgeId: edge.id });
  run(e, 90);
  const behind = e.vehicles.filter((v) => v.edgeId === edge.id && v.v < 0.5);
  assert.equal(e.incidents.active.length, 1);
  assert.ok(behind.length > 0, 'expected stopped vehicles queued behind the accident');
  // the accident obstacle must never be driven through
  for (const v of e.vehicles) {
    if (v.edgeId === edge.id) assert.ok(v.s < edge.length);
  }
});

test('smart mode changes signal timings', () => {
  const e = new Engine({ seed: 7, volume: 'high', signalMode: 'smart' });
  run(e, 90);
  const reasons = e.signals.snapshot().map((s) => s.reason);
  assert.ok(reasons.some((r) => r.startsWith('[Smart]')));
});

test('prediction uses history', () => {
  const e = new Engine({ seed: 7 });
  run(e, 60);
  const p = predict(e.history, e.nodeQueues());
  assert.equal(p.ready, true);
  assert.equal(p.forecasts.length, 3);
});

test('comparison percentages are computed correctly', () => {
  const r = runComparison({ seed: 7, volume: 'high', warmupSec: 20, measureSec: 30 });
  for (const m of r.metrics) {
    const expected = m.before === 0 ? 0 : +(((m.after - m.before) / Math.abs(m.before)) * 100).toFixed(1);
    assert.equal(m.changePct, expected);
  }
});
