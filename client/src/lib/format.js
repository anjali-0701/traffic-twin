export const LEVELS = ['smooth', 'moderate', 'heavy', 'critical', 'empty'];

export const LEVEL_COLORS = {
  smooth: '#49C9B0',
  moderate: '#E5C58B',
  heavy: '#E87C5A',
  critical: '#C8384F',
  empty: '#3a3042',
};

export const LEVEL_LABEL = {
  smooth: 'Smooth', moderate: 'Moderate', heavy: 'Heavy', critical: 'Critical', empty: 'Clear',
};

export const CHART_COLORS = ['#A78BFA', '#D1A45B', '#49C9B0', '#E87C5A', '#7546A6', '#E5C58B'];

export const fmt = (n, d = 0) => (n == null || Number.isNaN(n) ? '—' : Number(n).toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d }));

export const fmtTime = (sec) => {
  if (sec == null) return '—';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

export const VEHICLE_COLORS = {
  car: '#A78BFA',
  motorcycle: '#E5C58B',
  bus: '#49C9B0',
  truck: '#D1A45B',
  auto: '#7546A6',
  emergency: '#C8384F',
};
