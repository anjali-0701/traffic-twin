/**
 * vehicle.js
 * -----------------------------------------------------------------------------
 * Vehicle factory + routing helpers.
 *
 * A vehicle always lives "on a directed edge" at position `s` metres from the
 * edge start, moving towards the edge end. When it reaches an intersection it
 * picks the next edge to travel (routing). Routing prefers going straight,
 * never makes an immediate U-turn, and avoids closed roads.
 */

import { VEHICLE_TYPES } from '../constants.js';

let vehCounter = 0;

/** Weighted-random vehicle type using the `weight` field of each type. */
export function pickVehicleType(rng) {
  const keys = Object.keys(VEHICLE_TYPES);
  const weights = keys.map((k) => VEHICLE_TYPES[k].weight);
  return keys[rng.weighted(weights)];
}

/** Create a vehicle entering at the start of `edge`. */
export function createVehicle(edge, type, rng) {
  const def = VEHICLE_TYPES[type];
  return {
    id: `v${(vehCounter += 1)}`,
    type,
    def,
    edgeId: edge.id,
    cameFrom: edge.from, // node we entered this edge from (to prevent U-turns)
    s: 0, // front-bumper distance along the current edge (m)
    v: def.freeFlow * 0.6, // entry speed (m/s)
    accel: 0,
    waited: 0, // accumulated stopped time (s) — drives waiting-time metric
  };
}

/**
 * Choose the next edge when a vehicle crosses the intersection at `node`.
 * Returns an edge object, or null if there is nowhere sensible to go
 * (caller then despawns the vehicle as "arrived").
 */
export function chooseNextEdge(network, incidents, currentEdge, rng) {
  const nodeId = currentEdge.to;
  const outIds = network._outgoing.get(nodeId) || [];

  const candidates = [];
  const weights = [];
  for (const id of outIds) {
    const e = network._edgeIndex.get(id);
    if (!e) continue;
    if (e.to === currentEdge.from) continue; // no immediate U-turn
    if (incidents.isEdgeClosed(e.id)) continue; // avoid closed roads
    const dot = e.ux * currentEdge.ux + e.uz * currentEdge.uz; // 1 = straight
    candidates.push(e);
    weights.push(dot > 0.9 ? 3 : 1); // strong preference to continue straight
  }

  if (candidates.length === 0) {
    // Dead end (e.g. everything closed): allow a U-turn as a last resort.
    const back = network._edgeIndex.get(`${currentEdge.to}__${currentEdge.from}`);
    return back && !incidents.isEdgeClosed(back.id) ? back : null;
  }
  return candidates[rng.weighted(weights)];
}
