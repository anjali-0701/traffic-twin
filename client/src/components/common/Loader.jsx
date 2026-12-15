/** Loader — full-screen loading state shown until the road network arrives. */
export default function Loader({ label = 'Connecting to Traffic Twin engine…' }) {
  return (
    <div className="loader-screen">
      <div className="spinner" />
      <div className="muted">{label}</div>
    </div>
  );
}
