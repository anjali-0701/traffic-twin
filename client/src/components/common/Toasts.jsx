/** Toasts — transient confirmation / status messages (bottom-right). */
import { CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext.jsx';

const ICON = { teal: CheckCircle2, gold: Info, danger: AlertTriangle };

export default function Toasts() {
  const { toasts } = useSimulation();
  return (
    <div className="toast-wrap">
      {toasts.map((t) => {
        const Icon = ICON[t.kind] || Info;
        const color =
          t.kind === 'danger' ? 'var(--danger)' : t.kind === 'gold' ? 'var(--gold)' : 'var(--teal)';
        return (
          <div key={t.id} className={`toast ${t.kind}`}>
            <Icon size={18} style={{ color }} />
            <span>{t.message}</span>
          </div>
        );
      })}
    </div>
  );
}
