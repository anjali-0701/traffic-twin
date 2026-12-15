/**
 * signalController — view signal states, switch between manual and smart modes,
 * and set manual green timings for a specific intersection.
 */
import { simulationService } from '../services/simulationService.js';

export function getSignals(req, res) {
  res.json(simulationService.getSignals());
}

/** POST /api/signals/mode  { mode: 'manual' | 'smart' } */
export function setMode(req, res) {
  const { mode } = req.body || {};
  if (mode !== 'manual' && mode !== 'smart') {
    return res.status(400).json({ error: "mode must be 'manual' or 'smart'" });
  }
  res.json(simulationService.setSignalMode(mode));
}

/** POST /api/signals/timing  { nodeId, NS, EW } */
export function setTiming(req, res) {
  const { nodeId, NS, EW } = req.body || {};
  if (!nodeId) return res.status(400).json({ error: 'nodeId is required' });
  res.json(simulationService.setTiming(nodeId, { NS, EW }));
}
