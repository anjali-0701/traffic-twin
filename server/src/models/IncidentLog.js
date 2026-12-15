/**
 * IncidentLog — a historical record of an incident that was created during a
 * session (for the Incident Management history and reports).
 */
import mongoose from 'mongoose';

const IncidentLogSchema = new mongoose.Schema(
  {
    incidentId: String,
    type: { type: String, enum: ['accident', 'closure', 'breakdown', 'surge'] },
    label: String,
    severity: String,
    edgeId: String,
    simTimeCreated: Number,
    resolvedAt: Number,
  },
  { timestamps: true }
);

export const IncidentLog = mongoose.model('IncidentLog', IncidentLogSchema);
