import mongoose from 'mongoose';

/** Alerts persisted from real simulation events (incidents) and threshold breaches. */
const trafficAlertSchema = new mongoose.Schema({
  simId: { type: String, index: true },
  type: { type: String, required: true },
  severity: { type: String, enum: ['info', 'warning', 'critical'], default: 'warning', index: true },
  message: String,
  nodeId: String,
  simTime: Number,
  status: { type: String, enum: ['active', 'acknowledged', 'resolved'], default: 'active', index: true },
  resolvedAt: Date,
}, { timestamps: true });

export const TrafficAlert = mongoose.model('TrafficAlert', trafficAlertSchema);
export default TrafficAlert;
