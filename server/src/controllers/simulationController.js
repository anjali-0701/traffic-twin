/**
 * simulationController — REST endpoints for the live simulation: static road
 * network, current state/metrics/history and the playback controls.
 */
import { simulationService } from '../services/simulationService.js';
import { persistence } from '../services/persistenceService.js';

export function getNetwork(req, res) {
  res.json(simulationService.getNetwork());
}

export function getState(req, res) {
  res.json({
    snapshot: simulationService.getSnapshot(),
    dbMode: persistence.mode(),
  });
}

export function getMetrics(req, res) {
  res.json(simulationService.getMetrics());
}

export function getHistory(req, res) {
  res.json(simulationService.getHistory());
}

/** POST /api/simulation/control  { action, value? } */
export function control(req, res) {
  const { action, value } = req.body || {};
  switch (action) {
    case 'start': return res.json(simulationService.start());
    case 'pause': return res.json(simulationService.pause());
    case 'resume': return res.json(simulationService.resume());
    case 'reset': return res.json(simulationService.reset(value || {}));
    case 'speed': return res.json(simulationService.setSpeed(value));
    case 'volume': return res.json(simulationService.setVolume(value));
    default:
      return res.status(400).json({ error: `Unknown action: ${action}` });
  }
}
