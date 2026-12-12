import mongoose from 'mongoose';

/**
 * Periodic snapshot of network-level simulation metrics. These are the historical
 * samples that feed analytics (hourly/daily patterns) and the congestion-prediction
 * module (moving average / exponential smoothing / linear regression over this series).
 */
const trafficSnapshotSchema = new mongoose.Schema({
  simId: { type: String, index: true },
  areaId: { type: mongoose.Schema.Types.ObjectId, ref: 'GeographicArea', index: true },
  simTime: Number, // seconds of simulation time
  vehicles: Number,
  avgSpeed: Number, // m/s
  avgSpeedKmh: Number,
  congestionIndex: Number,
  avgWaitSec: Number,
  throughputPerHour: Number,
  activeIncidents: Number,
  networkHealth: Number,
  scenario: { type: String, default: 'normal' },
}, { timestamps: true });

trafficSnapshotSchema.index({ simId: 1, createdAt: 1 });

export const TrafficSnapshot = mongoose.model('TrafficSnapshot', trafficSnapshotSchema);
export default TrafficSnapshot;
