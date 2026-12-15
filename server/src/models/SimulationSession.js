/**
 * SimulationSession — a run of the simulation, with its configuration and the
 * final/summary metrics captured when the session is recorded.
 */
import mongoose from 'mongoose';

const SimulationSessionSchema = new mongoose.Schema(
  {
    label: { type: String, default: 'Live session' },
    seed: { type: Number, required: true },
    volume: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    signalMode: { type: String, enum: ['manual', 'smart'], default: 'manual' },
    durationSec: { type: Number, default: 0 },
    summary: {
      avgSpeedKmh: Number,
      congestionIndex: Number,
      avgWaitSec: Number,
      avgQueue: Number,
      efficiency: Number,
      throughputPerMin: Number,
    },
  },
  { timestamps: true }
);

export const SimulationSession = mongoose.model('SimulationSession', SimulationSessionSchema);
