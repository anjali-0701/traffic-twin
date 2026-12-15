import axios from 'axios';

// In development this is empty, so requests go to "/api" and Vite proxies them to
// the local backend. In production (Vercel) set VITE_API_URL to the deployed
// backend URL (e.g. https://traffic-twin-api.onrender.com) so requests go there.
export const API_BASE = import.meta.env.VITE_API_URL || '';

const api = axios.create({ baseURL: `${API_BASE}/api`, timeout: 40000 });

// attach JWT from localStorage
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('tt_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const message = err.response?.data?.error || err.message || 'Request failed';
    return Promise.reject(Object.assign(new Error(message), { response: err.response, details: err.response?.data?.details }));
  },
);

// ---- typed-ish helpers ----------------------------------------------------
export const AuthAPI = {
  register: (data) => api.post('/auth/register', data).then((r) => r.data),
  login: (data) => api.post('/auth/login', data).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  updateSettings: (data) => api.patch('/auth/settings', data).then((r) => r.data),
};

export const GeoAPI = {
  search: (q) => api.get('/geo/search', { params: { q } }).then((r) => r.data),
  extract: (body) => api.post('/geo/extract', body).then((r) => r.data),
  listAreas: () => api.get('/geo/areas').then((r) => r.data),
  saveArea: (body) => api.post('/geo/areas', body).then((r) => r.data),
  loadArea: (id) => api.post(`/geo/areas/${id}/load`).then((r) => r.data),
  deleteArea: (id) => api.delete(`/geo/areas/${id}`).then((r) => r.data),
};

export const SimAPI = {
  network: () => api.get('/sim/network').then((r) => r.data),
  snapshot: () => api.get('/sim/snapshot').then((r) => r.data),
  dashboard: () => api.get('/sim/dashboard').then((r) => r.data),
  control: (action, extra = {}) => api.post('/sim/control', { action, ...extra }).then((r) => r.data),
  scenarios: () => api.get('/sim/scenarios').then((r) => r.data),
  applyScenario: (body) => api.post('/sim/scenario', body).then((r) => r.data),
  intersections: () => api.get('/sim/intersections').then((r) => r.data),
  optimise: (nodeId) => api.post('/sim/intersections/optimise', { nodeId }).then((r) => r.data),
  restoreSignal: (nodeId) => api.post('/sim/intersections/restore', { nodeId }).then((r) => r.data),
  signalFailure: (nodeId, failed) => api.post('/sim/intersections/signal-failure', { nodeId, failed }).then((r) => r.data),
  route: (body) => api.post('/sim/route', body).then((r) => r.data),
  prediction: (body) => api.post('/sim/prediction', body).then((r) => r.data),
  analytics: () => api.get('/sim/analytics').then((r) => r.data),
  alerts: () => api.get('/sim/alerts').then((r) => r.data),
  report: (kind) => api.get(`/sim/reports/${kind}`).then((r) => r.data),
  analyticsCsvUrl: () => `${API_BASE}/api/sim/analytics/export.csv`,
};

export default api;
