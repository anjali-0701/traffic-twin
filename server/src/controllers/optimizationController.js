/**
 * optimizationController — runs and stores the before/after comparison
 * (fixed-time signals vs smart signals) under identical traffic demand.
 */
import { runComparison } from '../services/comparisonService.js';
import { persistence } from '../services/persistenceService.js';

/** POST /api/optimization/compare  { seed?, volume?, warmupSec?, measureSec? } */
export async function compare(req, res) {
  const { seed, volume, warmupSec, measureSec } = req.body || {};
  try {
    const result = runComparison({ seed, volume, warmupSec, measureSec });
    await persistence
      .saveComparison({
        config: result.config,
        before: result.before,
        after: result.after,
        metrics: result.metrics,
      })
      .catch(() => {});
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

export async function listComparisons(req, res) {
  res.json(await persistence.listComparisons(10));
}
