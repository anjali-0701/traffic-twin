/** PredictionPanel — trend-based congestion forecast with an honest explanation. */
import { api } from '../../services/api.js';
import { usePolling } from '../../hooks/usePolling.js';
import Panel from '../common/Panel.jsx';
import { nodeName } from '../../utils/names.js';
import { LineChart } from 'lucide-react';

export default function PredictionPanel() {
  const p = usePolling(api.getPrediction, 3000);
  return (
    <Panel eyebrow="Prediction" title="Expected congestion" icon={LineChart}>
      {!p ? <div className="muted">Loading…</div> : (
        <>
          <div className="grid cols-3">
            {p.forecasts.map((f) => (
              <div key={f.label} className="stat">
                <div className="stat-label">{f.label}</div>
                <div className="stat-value">{f.congestion == null ? '—' : f.congestion}<small> /100</small></div>
                <div className="stat-sub">{f.level}{f.vehicles != null ? ` · ~${f.vehicles} vehicles` : ''}</div>
              </div>
            ))}
          </div>
          {p.atRisk.length > 0 && (
            <p className="muted mt">Intersections at risk now: {p.atRisk.map((a) => `${nodeName(a.nodeId)} (${a.queue})`).join(', ')}</p>
          )}
          <p className="hint mt">
            How it works: {p.method} This is a simple trend extrapolation of this simulation's
            own history — not a trained AI model and not a real-world forecast.
          </p>
        </>
      )}
    </Panel>
  );
}
