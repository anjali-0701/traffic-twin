import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, validate } from '../middleware/common.js';
import { simManager } from '../sim/SimulationManager.js';
import { applyScenario, SCENARIOS } from '../services/scenarioService.js';
import { optimiseSignal, restoreSignal } from '../services/signalOptimisationService.js';
import { forecast } from '../services/predictionService.js';
import { computeRoute, compareRoutes } from '../services/routeService.js';
import { buildAnalytics, historyToCSV } from '../services/analyticsService.js';

const router = Router();
const entry = () => simManager.getDefault();

// ---- network + state -----------------------------------------------------

router.get('/network', asyncHandler(async (_req, res) => {
  res.json(entry().engine.network.toClientJSON());
}));

router.get('/snapshot', asyncHandler(async (_req, res) => {
  res.json(entry().engine.snapshot({ includeMetrics: true }));
}));

// Dashboard = network-level metrics + a slice of history
router.get('/dashboard', asyncHandler(async (_req, res) => {
  const e = entry();
  const m = e.engine.computeMetrics();
  res.json({
    metrics: m,
    scenario: e.scenario,
    speed: e.speed,
    running: e.engine.running,
    source: e.engine.network.meta.source,
    area: e.engine.network.meta.area,
    recentHistory: e.history.slice(-60),
    incidents: e.engine.incidents.slice(0, 10),
    vehicleDistribution: e.engine.vehicleTypeDistribution(),
  });
}));

// ---- controls ------------------------------------------------------------

const controlSchema = z.object({
  action: z.enum(['start', 'pause', 'resume', 'reset', 'speed', 'density']),
  speed: z.number().min(0.5).max(4).optional(),
  factor: z.number().min(0).max(3).optional(),
});

router.post('/control', validate(controlSchema), asyncHandler(async (req, res) => {
  const result = simManager.control('default', req.body.action, req.body);
  res.json(result);
}));

// ---- scenarios -----------------------------------------------------------

router.get('/scenarios', (_req, res) => {
  res.json({ scenarios: Object.entries(SCENARIOS).map(([key, v]) => ({ key, ...v })) });
});

const scenarioSchema = z.object({
  name: z.string(),
  linkId: z.string().optional(),
  nodeId: z.string().optional(),
  durationSec: z.number().min(10).max(600).optional(),
});

router.post('/scenario', validate(scenarioSchema), asyncHandler(async (req, res) => {
  const result = applyScenario(entry(), req.body.name, req.body);
  if (!result.ok) return res.status(400).json(result);
  res.json(result);
}));

// ---- intersections -------------------------------------------------------

router.get('/intersections', asyncHandler(async (_req, res) => {
  res.json({ intersections: entry().engine.intersectionStats() });
}));

const optimiseSchema = z.object({ nodeId: z.string() });

router.post('/intersections/optimise', validate(optimiseSchema), asyncHandler(async (req, res) => {
  const result = optimiseSignal(entry().engine, req.body.nodeId);
  res.status(result.ok ? 200 : 400).json(result);
}));

router.post('/intersections/restore', validate(optimiseSchema), asyncHandler(async (req, res) => {
  const result = restoreSignal(entry().engine, req.body.nodeId);
  res.status(result.ok ? 200 : 400).json(result);
}));

router.post('/intersections/signal-failure', validate(z.object({ nodeId: z.string(), failed: z.boolean() })), asyncHandler(async (req, res) => {
  const ok = entry().engine.setSignalFailure(req.body.nodeId, req.body.failed);
  res.status(ok ? 200 : 404).json({ ok });
}));

// ---- routing -------------------------------------------------------------

const routeSchema = z.object({
  from: z.string(),
  to: z.string(),
  mode: z.enum(['shortest', 'fastest', 'congestion']).optional(),
  compare: z.boolean().optional(),
});

router.post('/route', validate(routeSchema), asyncHandler(async (req, res) => {
  const e = entry().engine;
  if (req.body.compare) return res.json(compareRoutes(e, req.body.from, req.body.to));
  const result = computeRoute(e, req.body.from, req.body.to, req.body.mode || 'fastest');
  res.status(result.ok ? 200 : 404).json(result);
}));

// ---- prediction ----------------------------------------------------------

const predictSchema = z.object({
  method: z.enum(['moving_average', 'exponential_smoothing', 'linear_regression']).optional(),
  metric: z.enum(['congestionIndex', 'vehicles', 'avgSpeedKmh', 'avgWaitSec']).optional(),
  horizonSec: z.number().min(20).max(1800).optional(),
});

router.post('/prediction', validate(predictSchema), asyncHandler(async (req, res) => {
  const result = forecast(entry().history, req.body);
  res.status(result.ok ? 200 : 422).json(result);
}));

// ---- analytics -----------------------------------------------------------

router.get('/analytics', asyncHandler(async (_req, res) => {
  res.json(buildAnalytics(entry()));
}));

router.get('/analytics/export.csv', asyncHandler(async (_req, res) => {
  const csv = historyToCSV(entry().history);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="traffic-twin-history.csv"');
  res.send(csv);
}));

// ---- alerts --------------------------------------------------------------

router.get('/alerts', asyncHandler(async (_req, res) => {
  res.json({ alerts: entry().engine.incidents });
}));

// ---- reports -------------------------------------------------------------

router.get('/reports/:kind', asyncHandler(async (req, res) => {
  const e = entry();
  const m = e.engine.computeMetrics();
  const analytics = buildAnalytics(e);
  const kind = req.params.kind;
  const report = {
    kind,
    generatedAt: new Date().toISOString(),
    area: e.engine.network.meta.area,
    source: e.engine.network.meta.source,
    summary: {
      vehicles: m.vehicles,
      avgSpeedKmh: m.avgSpeedKmh,
      congestionIndex: m.congestionIndex,
      avgWaitSec: m.avgWaitSec,
      throughputPerHour: m.throughputPerHour,
      networkHealth: m.networkHealth,
      activeIncidents: m.activeIncidents,
      completedTrips: m.completedTrips,
    },
    topCongestedLinks: analytics.topCongestedLinks,
    scenarioComparison: analytics.scenarioComparison,
    peakWindow: analytics.peakWindow,
    findings: buildFindings(m, analytics),
    recommendations: buildRecommendations(m, analytics),
  };
  res.json(report);
}));

function buildFindings(m, a) {
  const f = [];
  f.push(`Network currently carries ${m.vehicles} vehicles at ${m.avgSpeedKmh} km/h average speed.`);
  f.push(`Congestion index is ${m.congestionIndex} (0 = free-flow, 1 = gridlock); network health ${m.networkHealth}/100.`);
  if (a.topCongestedLinks[0]) f.push(`Worst corridor: ${a.topCongestedLinks[0].name} at ${(a.topCongestedLinks[0].speedRatio * 100).toFixed(0)}% of free-flow speed.`);
  if (m.activeIncidents) f.push(`${m.activeIncidents} active incident(s) are affecting the network.`);
  return f;
}

function buildRecommendations(m, a) {
  const r = [];
  if (m.congestionIndex > 0.4) r.push('Run adaptive signal optimisation on the busiest intersections to rebalance green time.');
  if (a.topCongestedLinks.length) r.push(`Investigate ${a.topCongestedLinks[0].name} for capacity or signal-timing improvements.`);
  if (m.avgWaitSec > 25) r.push('Average wait exceeds 25 s — consider coordinated (green-wave) signal plans on arterials.');
  if (!r.length) r.push('Network is operating within healthy limits; maintain current signal plans.');
  return r;
}

export default router;
