/**
 * Route management — real road-graph routing (Dijkstra / A*) over the network's
 * directed links, with three modes:
 *   - shortest   : minimise distance
 *   - fastest    : minimise free-flow travel time
 *   - congestion : minimise CURRENT travel time (free-flow time inflated by live
 *                  congestion from the simulation), avoiding closed roads
 *
 * Returns geometry, distance, estimated time, and congestion exposure. Routes are
 * computed on the live graph and never pass through closed or disconnected roads.
 */

function linkDistance(link) { return link.length; }

export function computeRoute(engine, fromNodeId, toNodeId, mode = 'fastest') {
  const net = engine.network;
  if (!net.nodes.has(fromNodeId) || !net.nodes.has(toNodeId)) {
    return { ok: false, error: 'unknown origin or destination node' };
  }
  const g = net.graph;

  // snapshot current weights so we can restore them after a congestion-aware pass
  const original = new Map();
  for (const [id, e] of g.edges) original.set(id, e.ref.weight);

  const liveStats = mode === 'congestion' ? engine.computeMetrics().linkStats : null;

  for (const [id, e] of g.edges) {
    const link = net.links.get(id);
    if (!link) continue;
    if (mode === 'shortest') {
      e.ref.weight = linkDistance(link);
    } else if (mode === 'congestion') {
      const freeTime = link.length / Math.max(2, link.maxspeedMs);
      const ratio = liveStats?.[id]?.speedRatio ?? 1;
      e.ref.weight = freeTime / Math.max(0.1, ratio); // inflate time where slow
    } else { // fastest (free-flow time)
      e.ref.weight = link.length / Math.max(2, link.maxspeedMs);
    }
  }

  const speedHint = mode === 'shortest' ? 0 : 14;
  const res = g.astar(fromNodeId, toNodeId, { avoidBlocked: true, speedForHeuristic: speedHint });

  // restore weights
  for (const [id, w] of original) g.edges.get(id).ref.weight = w;

  if (!res) return { ok: false, error: 'no route found (origin and destination may be disconnected or all paths closed)' };

  let distance = 0, freeTime = 0, curTime = 0;
  const geometry = [];
  const exposure = { smooth: 0, moderate: 0, heavy: 0, critical: 0, empty: 0 };
  for (const linkId of res.edges) {
    const link = net.links.get(linkId);
    if (!link) continue;
    distance += link.length;
    freeTime += link.length / Math.max(2, link.maxspeedMs);
    const ratio = (mode === 'congestion' ? liveStats?.[linkId]?.speedRatio : null) ?? 1;
    curTime += (link.length / Math.max(2, link.maxspeedMs)) / Math.max(0.1, ratio);
    const level = liveStats?.[linkId]?.level || 'empty';
    exposure[level] = (exposure[level] || 0) + link.length;
    for (const p of link.points) geometry.push([+p.x.toFixed(2), +p.y.toFixed(2)]);
  }

  return {
    ok: true,
    mode,
    from: fromNodeId,
    to: toNodeId,
    links: res.edges,
    nodes: res.nodes,
    distanceM: +distance.toFixed(1),
    distanceKm: +(distance / 1000).toFixed(3),
    freeFlowTimeSec: +freeTime.toFixed(1),
    estimatedTimeSec: +(mode === 'congestion' ? curTime : freeTime).toFixed(1),
    congestionExposureM: Object.fromEntries(Object.entries(exposure).map(([k, v]) => [k, +v.toFixed(0)])),
    geometry,
  };
}

/** Compare the three modes between the same OD pair for the UI's route comparison. */
export function compareRoutes(engine, fromNodeId, toNodeId) {
  return {
    shortest: computeRoute(engine, fromNodeId, toNodeId, 'shortest'),
    fastest: computeRoute(engine, fromNodeId, toNodeId, 'fastest'),
    congestion: computeRoute(engine, fromNodeId, toNodeId, 'congestion'),
  };
}
