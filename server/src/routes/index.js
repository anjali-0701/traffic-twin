/**
 * routes/index.js
 * -----------------------------------------------------------------------------
 * Mounts every REST route under /api. Each resource lives in its own router so
 * the API surface stays easy to read. See docs/API_DOCUMENTATION.md.
 */
import { Router } from 'express';

import * as sim from '../controllers/simulationController.js';
import * as signals from '../controllers/signalController.js';
import * as incidents from '../controllers/incidentController.js';
import * as analytics from '../controllers/analyticsController.js';
import * as optimization from '../controllers/optimizationController.js';
import * as sessions from '../controllers/sessionController.js';
import { dbState } from '../config/db.js';

const router = Router();

router.get('/health', (req, res) =>
  res.json({ status: 'ok', db: dbState(), time: new Date().toISOString() })
);

// Simulation
router.get('/simulation/network', sim.getNetwork);
router.get('/simulation/state', sim.getState);
router.get('/simulation/metrics', sim.getMetrics);
router.get('/simulation/history', sim.getHistory);
router.post('/simulation/control', sim.control);

// Signals
router.get('/signals', signals.getSignals);
router.post('/signals/mode', signals.setMode);
router.post('/signals/timing', signals.setTiming);

// Incidents
router.get('/incidents', incidents.getIncidents);
router.post('/incidents', incidents.createIncident);
router.delete('/incidents/:id', incidents.resolveIncident);
router.get('/incidents/history', incidents.getIncidentHistory);

// Analytics & prediction
router.get('/analytics', analytics.getAnalytics);
router.get('/prediction', analytics.getPrediction);

// Optimization (before/after comparison)
router.post('/optimization/compare', optimization.compare);
router.get('/optimization/history', optimization.listComparisons);

// Sessions
router.post('/sessions', sessions.saveSession);
router.get('/sessions', sessions.listSessions);

export default router;
