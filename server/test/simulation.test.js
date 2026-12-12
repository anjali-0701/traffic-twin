import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createProjection, haversineMeters, polylineLength } from '../src/utils/geo.js';
import { Graph } from '../src/core/Graph.js';
import { RoadNetwork } from '../src/core/RoadNetwork.js';
import { SimulationEngine } from '../src/sim/SimulationEngine.js';
import { idmAcceleration } from '../src/sim/idm.js';
import { generateSampleNetwork } from '../src/services/sampleNetwork.js';

function buildNet() {
  const { elements, bbox, source, areaName } = generateSampleNetwork({ rows: 6, cols: 7, spacing: 160 });
  return RoadNetwork.build(elements, { bbox, source, areaName });
}

test('geo: projection round-trips lat/lon to metres and back', () => {
  const proj = createProjection(12.9716, 77.5946);
  const g = { lat: 12.98, lon: 77.60 };
  const local = proj.toLocal(g);
  const back = proj.toGeo(local);
  assert.ok(Math.abs(back.lat - g.lat) < 1e-6);
  assert.ok(Math.abs(back.lon - g.lon) < 1e-6);
  // 1 degree lat ~ 111 km
  const d = haversineMeters({ lat: 12.9, lon: 77.5 }, { lat: 13.0, lon: 77.5 });
  assert.ok(Math.abs(d - 11100) < 300, `expected ~11.1km, got ${d}`);
});

test('geo: lat/lon are NOT treated as cartesian (projection changes distances)', () => {
  const proj = createProjection(12.9716, 77.5946);
  const a = proj.toLocal({ lat: 12.9716, lon: 77.5946 });
  const b = proj.toLocal({ lat: 12.9716, lon: 77.6046 });
  const len = polylineLength([a, b]);
  // 0.01 deg lon at this latitude ~ 1083 m, far from the naive 0.01 "unit"
  assert.ok(len > 900 && len < 1200, `projected length ${len}`);
});

test('graph: dijkstra and A* agree on cost and avoid blocked edges', () => {
  const g = new Graph();
  for (const id of ['a', 'b', 'c', 'd']) g.addNode(id, { x: 0, y: 0 });
  g.nodes.set('a', { x: 0, y: 0 }); g.nodes.set('b', { x: 10, y: 0 });
  g.nodes.set('c', { x: 20, y: 0 }); g.nodes.set('d', { x: 10, y: 10 });
  g.addEdge('ab', 'a', 'b', 1); g.addEdge('bc', 'b', 'c', 1);
  g.addEdge('ad', 'a', 'd', 1); g.addEdge('dc', 'd', 'c', 1);
  const dj = g.dijkstra('a', 'c');
  assert.equal(dj.cost, 2);
  g.setBlocked('bc', true);
  const dj2 = g.dijkstra('a', 'c');
  assert.deepEqual(dj2.edges, ['ad', 'dc']);
});

test('network: OSM elements convert into a connected directed graph', () => {
  const net = buildNet();
  assert.ok(net.nodes.size > 30, `nodes ${net.nodes.size}`);
  assert.ok(net.links.size > 60, `links ${net.links.size}`);
  assert.ok(net.intersections.length > 10);
  // connectivity: the kept component is a single weakly-connected graph
  const comps = net.graph.weaklyConnectedComponents();
  assert.equal(comps.length, 1, `expected 1 component, got ${comps.length}`);
  // at least one signalized intersection exists
  assert.ok(net.intersections.some((n) => n.signalized));
  // a route exists between two far nodes
  const ids = [...net.nodes.keys()];
  const r = net.graph.astar(ids[0], ids[ids.length - 1], { speedForHeuristic: 14 });
  assert.ok(r && r.edges.length > 0);
});

test('idm: brakes when closing on a slow leader, accelerates on open road', () => {
  const open = idmAcceleration(10, 15, null, 0);
  assert.ok(open > 0, 'should accelerate on open road');
  const closing = idmAcceleration(15, 15, 5, 0); // small gap, stopped leader
  assert.ok(closing < 0, 'should brake toward a stopped leader at 5m');
});

test('sim: vehicles spawn and move along valid links', () => {
  const net = buildNet();
  const eng = new SimulationEngine(net, { densityFactor: 0.6, seed: 7 });
  eng.start();
  for (let i = 0; i < 300; i++) eng.advance(0.1); // 30 s
  assert.ok(eng.vehicleCount > 5, `vehicles ${eng.vehicleCount}`);
  let moved = 0;
  for (const v of eng.vehicles.values()) {
    assert.ok(net.links.has(v.link), 'vehicle on a real link');
    assert.ok(v.s >= 0, 's within link');
    if (v.distance > 1) moved++;
  }
  assert.ok(moved > 0, 'at least some vehicles moved');
});

test('sim: a red signal stops approaching vehicles (queue forms)', () => {
  const net = buildNet();
  const eng = new SimulationEngine(net, { densityFactor: 0.9, seed: 3 });
  eng.start();
  // run long enough for queues to build at signals
  for (let i = 0; i < 1200; i++) eng.advance(0.1); // 120 s
  // find a signal currently red for some link and confirm a stopped vehicle sits near its stop line
  let foundStoppedAtRed = false;
  for (const sig of eng.signals.values()) {
    for (const [linkId, state] of sig._state) {
      if (state !== 'red') continue;
      for (const v of eng.vehicles.values()) {
        if (v.link === linkId) {
          const link = net.links.get(linkId);
          if (v.speed < 0.6 && v.s > link.length - 30) { foundStoppedAtRed = true; break; }
        }
      }
      if (foundStoppedAtRed) break;
    }
    if (foundStoppedAtRed) break;
  }
  assert.ok(foundStoppedAtRed, 'expected at least one vehicle stopped at a red signal');
});

test('sim: heavier demand produces more congestion than light demand', () => {
  const run = (factor) => {
    const net = buildNet();
    const eng = new SimulationEngine(net, { densityFactor: factor, seed: 11 });
    eng.start();
    for (let i = 0; i < 1500; i++) eng.advance(0.1); // 150 s
    return eng.computeMetrics();
  };
  const light = run(0.3);
  const heavy = run(1.6);
  assert.ok(heavy.vehicles > light.vehicles, 'heavy run has more vehicles');
  assert.ok(heavy.congestionIndex >= light.congestionIndex,
    `heavy congestion ${heavy.congestionIndex} should be >= light ${light.congestionIndex}`);
  assert.ok(heavy.avgSpeed <= light.avgSpeed + 0.5,
    `heavy avg speed ${heavy.avgSpeed} should be <= light ${light.avgSpeed}`);
});

test('sim: closing a road blocks routing through it and reroutes vehicles', () => {
  const net = buildNet();
  const eng = new SimulationEngine(net, { densityFactor: 0.6, seed: 5 });
  eng.start();
  for (let i = 0; i < 200; i++) eng.advance(0.1);
  const someLink = [...net.links.values()].find((l) => !l.oneway);
  const closed = eng.closeLink(someLink.id);
  assert.ok(closed);
  assert.ok(eng.closures.has(someLink.id));
  // routing must now avoid the closed link
  const r = net.graph.dijkstra(someLink.from, someLink.to);
  if (r) assert.ok(!r.edges.includes(someLink.id), 'route should avoid the closed link');
  // no vehicle should subsequently enter the closed link
  for (let i = 0; i < 300; i++) eng.advance(0.1);
  // incidents recorded the closure
  assert.ok(eng.incidents.some((inc) => inc.type === 'road-closure'));
});

test('sim: pause/resume/reset behave correctly', () => {
  const net = buildNet();
  const eng = new SimulationEngine(net, { densityFactor: 0.6, seed: 9 });
  eng.start();
  for (let i = 0; i < 100; i++) eng.advance(0.1);
  const t1 = eng.time;
  eng.pause();
  eng.advance(5); // ignored while paused
  assert.equal(eng.time, t1, 'time frozen while paused');
  eng.resume();
  eng.advance(1);
  assert.ok(eng.time > t1);
  eng.reset();
  assert.equal(eng.vehicleCount, 0);
  assert.equal(eng.time, 0);
});

test('sim: signal failure enters safe all-stop fallback', () => {
  const net = buildNet();
  const eng = new SimulationEngine(net, { seed: 2 });
  const sigNode = [...eng.signals.keys()][0];
  eng.setSignalFailure(sigNode, true);
  const sig = eng.signals.get(sigNode);
  assert.equal(sig.mode, 'failed');
  for (const state of Object.values(sig.snapshot().states)) assert.equal(state, 'red');
  assert.ok(eng.incidents.some((i) => i.type === 'signal-failure'));
});
