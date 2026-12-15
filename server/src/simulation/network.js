/**
 * network.js
 * -----------------------------------------------------------------------------
 * Builds the PROCEDURAL road network — a seeded grid city.
 *
 * This is a *simulated* environment, not a real geographical map. It is laid
 * out as a regular grid of intersections ("nodes") joined by road segments.
 * Every road is represented twice, once per travel direction ("directed
 * edges"), so opposing traffic keeps to its own side (right-hand driving).
 *
 * The output is split into:
 *   - static geometry (nodes, edges, buildings)  -> sent to the client ONCE
 *   - topology helpers (outgoing edges per node)  -> used by the engine
 */

import { GRID } from './constants.js';
import { createRng } from './rng.js';

const STOP_SETBACK = 8; // metres before the intersection centre where cars queue

/** Build the full grid network for a given seed. */
export function buildNetwork(seed = 7) {
  const rng = createRng(seed);
  const { COLS, ROWS, SPACING, LANE_WIDTH } = GRID;

  // ── Nodes (intersections) ──────────────────────────────────────────────
  const nodes = [];
  const nodeIndex = new Map(); // "c,r" -> node
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const node = {
        id: `n_${c}_${r}`,
        c,
        r,
        x: (c - (COLS - 1) / 2) * SPACING,
        z: (r - (ROWS - 1) / 2) * SPACING,
        boundary: c === 0 || c === COLS - 1 || r === 0 || r === ROWS - 1,
      };
      nodes.push(node);
      nodeIndex.set(`${c},${r}`, node);
    }
  }
  const getNode = (c, r) => nodeIndex.get(`${c},${r}`);

  // ── Directed edges (one per travel direction on each road) ─────────────
  const edges = [];
  const edgeIndex = new Map();
  const addEdge = (from, to) => {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const length = Math.hypot(dx, dz);
    const ux = dx / length;
    const uz = dz / length;
    // Perpendicular (to the LEFT of travel). Offsetting by the same signed
    // amount for both directions puts them on opposite sides automatically,
    // because each direction has an opposite unit vector.
    const px = -uz;
    const pz = ux;
    const off = LANE_WIDTH / 2;
    const edge = {
      id: `${from.id}__${to.id}`,
      from: from.id,
      to: to.id,
      // lane centreline, offset to the correct side of the road
      ax: from.x + px * off,
      az: from.z + pz * off,
      bx: to.x + px * off,
      bz: to.z + pz * off,
      ux,
      uz,
      length,
      stopLine: length - STOP_SETBACK, // where a car waits at a red light
      axis: Math.abs(dx) > Math.abs(dz) ? 'H' : 'V', // horizontal / vertical road
      heading: Math.atan2(ux, uz), // yaw so a model faces its travel direction
    };
    edges.push(edge);
    edgeIndex.set(edge.id, edge);
  };

  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const a = getNode(c, r);
      if (c < COLS - 1) {
        const b = getNode(c + 1, r);
        addEdge(a, b);
        addEdge(b, a);
      }
      if (r < ROWS - 1) {
        const b = getNode(c, r + 1);
        addEdge(a, b);
        addEdge(b, a);
      }
    }
  }

  // ── Topology: outgoing edges per node ──────────────────────────────────
  const outgoing = new Map();
  nodes.forEach((n) => outgoing.set(n.id, []));
  edges.forEach((e) => outgoing.get(e.from).push(e.id));

  // ── Buildings (decorative, deterministic) ──────────────────────────────
  // One cluster per city block. Purely visual — they never affect traffic.
  const buildings = [];
  const palette = ['#4a3d5c', '#56466b', '#3d3250', '#62507a'];
  for (let r = 0; r < ROWS - 1; r += 1) {
    for (let c = 0; c < COLS - 1; c += 1) {
      const n00 = getNode(c, r);
      const n11 = getNode(c + 1, r + 1);
      const cx = (n00.x + n11.x) / 2;
      const cz = (n00.z + n11.z) / 2;
      const blockHalf = SPACING / 2 - LANE_WIDTH - 5; // keep clear of the roads
      const count = rng.int(2, 4);
      for (let i = 0; i < count; i += 1) {
        const w = rng.range(10, blockHalf);
        const d = rng.range(10, blockHalf);
        const h = rng.range(8, 30);
        buildings.push({
          id: `b_${c}_${r}_${i}`,
          x: cx + rng.range(-blockHalf + w / 2, blockHalf - w / 2),
          z: cz + rng.range(-blockHalf + d / 2, blockHalf - d / 2),
          w,
          d,
          h,
          color: palette[rng.int(0, palette.length - 1)],
          lit: rng.next() > 0.45, // some windows glow
        });
      }
    }
  }

  return {
    seed,
    meta: { cols: COLS, rows: ROWS, spacing: SPACING, laneWidth: LANE_WIDTH },
    nodes,
    edges,
    buildings,
    // helpers (not serialised to the client)
    _getNode: getNode,
    _edgeIndex: edgeIndex,
    _outgoing: outgoing,
  };
}

/** Serialisable static geometry only (safe to JSON + stream to the client). */
export function serializeNetwork(net) {
  return {
    seed: net.seed,
    meta: net.meta,
    nodes: net.nodes.map(({ id, x, z, boundary }) => ({ id, x, z, boundary })),
    edges: net.edges.map((e) => ({
      id: e.id,
      from: e.from,
      to: e.to,
      ax: e.ax,
      az: e.az,
      bx: e.bx,
      bz: e.bz,
      axis: e.axis,
      heading: e.heading,
      length: e.length,
    })),
    buildings: net.buildings,
  };
}
