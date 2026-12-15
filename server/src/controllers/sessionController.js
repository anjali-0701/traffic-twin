/**
 * sessionController — record a snapshot of the current run as a saved session,
 * and list previously saved sessions.
 */
import { simulationService } from '../services/simulationService.js';
import { persistence } from '../services/persistenceService.js';

/** POST /api/sessions  { label? } */
export async function saveSession(req, res) {
  const e = simulationService.engine;
  const m = e.metrics;
  const doc = {
    label: (req.body && req.body.label) || 'Recorded session',
    seed: e.seed,
    volume: e.volumeKey,
    signalMode: e.signalMode,
    durationSec: +e.simTime.toFixed(1),
    summary: {
      avgSpeedKmh: m.avgSpeedKmh,
      congestionIndex: m.congestionIndex,
      avgWaitSec: m.avgWaitSec,
      avgQueue: m.avgQueue,
      efficiency: m.efficiency,
      throughputPerMin: m.throughputPerMin,
    },
  };
  const saved = await persistence.saveSession(doc);
  res.status(201).json(saved);
}

export async function listSessions(req, res) {
  res.json(await persistence.listSessions(20));
}
