export const LEVELS = ['smooth', 'moderate', 'heavy', 'critical', 'empty'];

export const LEVEL_COLORS = {
  smooth: '#34D399',
  moderate: '#FBBF24',
  heavy: '#FB923C',
  critical: '#F43F5E',
  empty: '#352c57',
};

export const LEVEL_LABEL = {
  smooth: 'Smooth', moderate: 'Moderate', heavy: 'Heavy', critical: 'Critical', empty: 'Clear',
};

export const CHART_COLORS = ['#4F8CFF', '#8B5CF6', '#F472B6', '#2DD4BF', '#FBBF24', '#A3E635', '#22D3EE', '#FB923C'];

export const fmt = (n, d = 0) => (n == null || Number.isNaN(n) ? '—' : Number(n).toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d }));

export const fmtTime = (sec) => {
  if (sec == null) return '—';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

export const VEHICLE_COLORS = {
  car: '#4F8CFF',
  motorcycle: '#A3E635',
  bus: '#2DD4BF',
  truck: '#FBBF24',
  auto: '#F472B6',
  emergency: '#F43F5E',
};
