/**
 * Snapshot — a periodic record of network-wide metrics at a point in sim time.
 * We DO NOT store every animation frame; snapshots are sampled occasionally so
 * history stays small and useful.
 */
import mongoose from 'mongoose';

const SnapshotSchema = new mongoose.Schema(
  {
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'SimulationSession' },
    simTime: Number,
    vehicles: Number,
    avgSpeedKmh: Number,
    congestionIndex: Number,
    avgWaitSec: Number,
    avgQueue: Number,
    efficiency: Number,
    throughputPerMin: Number,
  },
  { timestamps: true }
);

export const Snapshot = mongoose.model('Snapshot', SnapshotSchema);
