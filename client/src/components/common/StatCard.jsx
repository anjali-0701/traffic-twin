/**
 * StatCard — a single metric tile with an icon, big value and optional sub-text.
 * The coloured top bar + icon tint come from the `accent` CSS colour.
 */
export default function StatCard({ icon: Icon, label, value, unit, sub, accent = 'var(--teal)' }) {
  return (
    <div className="stat" style={{ '--accent': accent }}>
      {Icon && (
        <div className="stat-icon">
          <Icon size={19} />
        </div>
      )}
      <div className="stat-label">{label}</div>
      <div className="stat-value">
        {value}
        {unit && <small> {unit}</small>}
      </div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}
