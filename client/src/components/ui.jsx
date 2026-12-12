import { motion } from 'framer-motion';
import { LEVEL_COLORS, LEVEL_LABEL } from '../lib/format.js';

export function Card({ className = '', children, ...rest }) {
  return <div className={`card ${className}`} {...rest}>{children}</div>;
}

export function Section({ title, right, children, className = '' }) {
  return (
    <div className={`card card-pad ${className}`}>
      {(title || right) && (
        <div className="mb-4 flex items-center justify-between">
          {title && <h3 className="section-title">{title}</h3>}
          {right}
        </div>
      )}
      {children}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, unit, sub, accent = 'lavender' }) {
  const accentMap = {
    lavender: 'text-lavender', gold: 'text-gold', jade: 'text-jade', critical: 'text-critical',
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      className="card card-pad relative overflow-hidden"
    >
      <div className="flex items-start justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted">{label}</span>
        {Icon && <Icon size={18} className={accentMap[accent] || 'text-lavender'} />}
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="stat-value">{value}</span>
        {unit && <span className="text-sm text-muted">{unit}</span>}
      </div>
      {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
    </motion.div>
  );
}

export function LevelBadge({ level }) {
  const color = LEVEL_COLORS[level] || LEVEL_COLORS.empty;
  return (
    <span className="chip" style={{ background: `${color}22`, color }}>
      <span className="dot" style={{ background: color }} />
      {LEVEL_LABEL[level] || level}
    </span>
  );
}

export function Spinner({ label }) {
  return (
    <div className="flex items-center gap-3 text-muted">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-lavender/30 border-t-lavender" />
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
}

export function Empty({ title, hint }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 py-12 text-center">
      <div className="text-sm font-medium text-warm">{title}</div>
      {hint && <div className="mt-1 max-w-sm text-xs text-muted">{hint}</div>}
    </div>
  );
}

export function SourceBadge({ source, warning }) {
  if (!source) return null;
  const real = source === 'overpass';
  return (
    <span
      className="chip"
      title={warning || (real ? 'Real OpenStreetMap road geometry' : 'Synthetic sample network — not real geographic data')}
      style={{
        background: real ? 'rgba(73,201,176,0.15)' : 'rgba(232,124,90,0.15)',
        color: real ? '#49C9B0' : '#E87C5A',
      }}
    >
      {real ? 'OSM data' : 'Sample data'}
    </span>
  );
}
