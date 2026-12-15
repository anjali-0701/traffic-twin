/**
 * analyticsController — the data behind the Traffic Analytics charts, plus the
 * traffic prediction. All of it is derived from the live simulation.
 */
import { simulationService } from '../services/simulationService.js';
import { VEHICLE_TYPES } from '../simulation/constants.js';

export function getAnalytics(req, res) {
  const history = simulationService.getHistory();
  const metrics = simulationService.getMetrics();
  const snapshot = simulationService.getSnapshot();

  // Live vehicle-type distribution (counts by type).
  const distribution = Object.keys(VEHICLE_TYPES).map((type) => ({
    type,
    count: snapshot.vehicles.filter((v) => v.type === type).length,
  }));

  // Per-intersection queue load, worst first.
  const intersections = simulationService.engine
    .nodeQueues()
    .sort((a, b) => b.total - a.total)
    .slice(0, 8)
    .map((q) => ({ nodeId: q.nodeId, ns: q.ns, ew: q.ew, total: q.total }));

  res.json({ history, metrics, distribution, intersections });
}

export function getPrediction(req, res) {
  res.json(simulationService.getPrediction());
}
