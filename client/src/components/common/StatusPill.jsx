/**
 * StatusPill — shows whether the live simulation is running / paused / offline,
 * plus the connection state. Visible on every screen's top bar.
 */
import { useSimulation } from '../../context/SimulationContext.jsx';

export default function StatusPill() {
  const { connected, running } = useSimulation();

  let label = 'Offline';
  let dot = 'off';
  if (connected && running) { label = 'Live simulation running'; dot = 'live'; }
  else if (connected && !running) { label = 'Paused'; dot = 'paused'; }

  return (
    <span className="status">
      <span className={`dot ${dot}`} />
      {label}
    </span>
  );
}
