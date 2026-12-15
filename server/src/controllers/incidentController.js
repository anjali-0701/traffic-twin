/**
 * incidentController — create, list and resolve traffic incidents.
 */
import { simulationService } from '../services/simulationService.js';
import { persistence } from '../services/persistenceService.js';

const TYPES = ['accident', 'closure', 'breakdown', 'surge'];

export function getIncidents(req, res) {
  res.json(simulationService.getIncidents());
}

/** POST /api/incidents  { type, edgeId?, severity?, duration? } */
export function createIncident(req, res) {
  const { type, edgeId, severity, duration } = req.body || {};
  if (!TYPES.includes(type)) {
    return res.status(400).json({ error: `type must be one of ${TYPES.join(', ')}` });
  }
  if ((type === 'accident' || type === 'closure' || type === 'breakdown') && !edgeId) {
    return res.status(400).json({ error: `${type} requires an edgeId (road segment)` });
  }
  try {
    const inc = simulationService.addIncident({ type, edgeId, severity, duration });
    res.status(201).json(inc);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

/** DELETE /api/incidents/:id */
export function resolveIncident(req, res) {
  const ok = simulationService.removeIncident(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Incident not found' });
  res.json({ resolved: req.params.id });
}

export async function getIncidentHistory(req, res) {
  res.json(await persistence.listIncidents(50));
}
