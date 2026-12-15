/** ComparisonPanel — runs the fair fixed-time vs smart-signal experiment. */
import { useState } from 'react';
import { Scale, Loader2 } from 'lucide-react';
import { api } from '../../services/api.js';
import Panel from '../common/Panel.jsx';
import { useSimulation } from '../../context/SimulationContext.jsx';

export default function ComparisonPanel() {
  const { volume, toast } = useSimulation();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const run = async () => {
    setBusy(true);
    try {
      const r = await api.compare({ volume });
      setResult(r);
      toast('Comparison complete', 'teal');
    } catch (e) {
      toast(e.message, 'danger');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel eyebrow="Before vs after" title="Smart signal comparison" icon={Scale}
      right={<button className="btn btn-primary btn-sm" disabled={busy} onClick={run}>
        {busy ? <><Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> Running…</> : 'Run comparison'}
      </button>}>
      <p className="hint mb">
        Runs the same traffic demand twice on a hidden copy of the city (traffic volume: {volume}):
        first with fixed-time signals (before), then with smart signals (after).
      </p>
      {result && (
        <>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
            <thead>
              <tr className="muted" style={{ textAlign: 'left' }}>
                <th style={{ padding: 8 }}>Metric</th><th>Before</th><th>After</th><th>Change</th>
              </tr>
            </thead>
            <tbody>
              {result.metrics.map((m) => (
                <tr key={m.key} style={{ borderTop: '1px solid var(--glass-border)' }}>
                  <td style={{ padding: 9 }}>{m.label}</td>
                  <td>{m.before} {m.unit}</td>
                  <td>{m.after} {m.unit}</td>
                  <td style={{ color: m.improved ? 'var(--teal)' : 'var(--danger)', fontWeight: 600 }}>
                    {m.changePct > 0 ? '+' : ''}{m.changePct}% {m.improved ? '▲ better' : '▼ worse'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint mt">
            Smart signals give each direction just enough green to clear its queue and skip
            green time for empty approaches, so vehicles wait less and more get through.
          </p>
        </>
      )}
    </Panel>
  );
}
