/**
 * OptimizationResult — a saved before/after comparison (fixed-time vs smart
 * signals) so results can be reviewed later.
 */
import mongoose from 'mongoose';

const OptimizationResultSchema = new mongoose.Schema(
  {
    config: {
      seed: Number,
      volume: String,
      warmupSec: Number,
      measureSec: Number,
    },
    before: { type: mongoose.Schema.Types.Mixed },
    after: { type: mongoose.Schema.Types.Mixed },
    metrics: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

export const OptimizationResult = mongoose.model('OptimizationResult', OptimizationResultSchema);
