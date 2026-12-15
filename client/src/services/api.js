/**
 * api.js — thin wrappers around the backend REST API. Every call returns parsed
 * JSON or throws an Error with the server's message.
 */
import { API_URL } from './config.js';

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed: ${res.status}`);
  return data;
}

export const api = {
  // Simulation
  getNetwork: () => request('/simulation/network'),
  getState: () => request('/simulation/state'),
  getHistory: () => request('/simulation/history'),
  control: (action, value) =>
    request('/simulation/control', { method: 'POST', body: JSON.stringify({ action, value }) }),

  // Signals
  getSignals: () => request('/signals'),
  setSignalMode: (mode) =>
    request('/signals/mode', { method: 'POST', body: JSON.stringify({ mode }) }),
  setTiming: (nodeId, NS, EW) =>
    request('/signals/timing', { method: 'POST', body: JSON.stringify({ nodeId, NS, EW }) }),

  // Incidents
  getIncidents: () => request('/incidents'),
  createIncident: (spec) =>
    request('/incidents', { method: 'POST', body: JSON.stringify(spec) }),
  resolveIncident: (id) => request(`/incidents/${id}`, { method: 'DELETE' }),

  // Analytics & prediction
  getAnalytics: () => request('/analytics'),
  getPrediction: () => request('/prediction'),

  // Optimization comparison
  compare: (opts) =>
    request('/optimization/compare', { method: 'POST', body: JSON.stringify(opts || {}) }),

  // Sessions
  saveSession: (label) =>
    request('/sessions', { method: 'POST', body: JSON.stringify({ label }) }),
  listSessions: () => request('/sessions'),
};
