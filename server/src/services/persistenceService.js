/**
 * persistenceService.js
 * -----------------------------------------------------------------------------
 * One storage API for the whole app, with two interchangeable back-ends:
 *   - MongoDB (via Mongoose models) when a database is connected
 *   - a capped in-memory store otherwise
 *
 * Controllers call these methods and never need to know which back-end is live.
 */

import { dbState } from '../config/db.js';
import { SimulationSession } from '../models/SimulationSession.js';
import { Snapshot } from '../models/Snapshot.js';
import { IncidentLog } from '../models/IncidentLog.js';
import { OptimizationResult } from '../models/OptimizationResult.js';

// In-memory fallback stores (most-recent-first, capped).
const mem = {
  sessions: [],
  snapshots: [],
  incidents: [],
  comparisons: [],
};
const CAP = 200;
const useDb = () => dbState().connected;
const push = (arr, item) => {
  arr.unshift({ _id: `mem_${Date.now()}_${arr.length}`, createdAt: new Date(), ...item });
  if (arr.length > CAP) arr.length = CAP;
  return arr[0];
};

export const persistence = {
  mode: () => dbState().mode,

  async saveSession(doc) {
    if (useDb()) return SimulationSession.create(doc);
    return push(mem.sessions, doc);
  },
  async listSessions(limit = 20) {
    if (useDb()) return SimulationSession.find().sort({ createdAt: -1 }).limit(limit).lean();
    return mem.sessions.slice(0, limit);
  },

  async saveSnapshot(doc) {
    if (useDb()) return Snapshot.create(doc);
    return push(mem.snapshots, doc);
  },

  async logIncident(doc) {
    if (useDb()) return IncidentLog.create(doc);
    return push(mem.incidents, doc);
  },
  async listIncidents(limit = 50) {
    if (useDb()) return IncidentLog.find().sort({ createdAt: -1 }).limit(limit).lean();
    return mem.incidents.slice(0, limit);
  },

  async saveComparison(doc) {
    if (useDb()) return OptimizationResult.create(doc);
    return push(mem.comparisons, doc);
  },
  async listComparisons(limit = 10) {
    if (useDb()) return OptimizationResult.find().sort({ createdAt: -1 }).limit(limit).lean();
    return mem.comparisons.slice(0, limit);
  },
};
