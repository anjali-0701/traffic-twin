import { useState } from 'react';
import { TrendingUp, Play } from 'lucide-react';
import {
  ComposedChart, Area, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine,
} from 'recharts';
import { SimAPI } from '../services/api.js';
import { Section, Spinner, Empty } from '../components/ui.jsx';

const tooltipStyle = { background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.08)', color: '#1E2140', borderRadius: 12, fontSize: 12 };
const METHODS = [
  { key: 'exponential_smoothing', label: 'Exponential smoothing (Holt)' },
  { key: 'moving_average', label: 'Moving average' },
  { key: 'linear_regression', label: 'Linear regression' },
];
const METRICS = [
  { key: 'congestionIndex', label: 'Congestion index' },
  { key: 'vehicles', label: 'Vehicle count' },
  { key: 'avgSpeedKmh', label: 'Average speed (km/h)' },
  { key: 'avgWaitSec', label: 'Average wait (s)' },
];

export default function Prediction() {
  const [method, setMethod] = useState('exponential_smoothing');
  const [metric, setMetric] = useState('congestionIndex');
  const [horizon, setHorizon] = useState(180);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const run = async () => {
    setBusy(true); setErr(''); setRes(null);
    try {
      const r = await SimAPI.prediction({ method, metric, horizonSec: horizon });
      if (!r.ok) setErr(r.error); else setRes(r);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const chartData = res?.points.map((p) => ({
    t: p.offsetSec,
    value: metric === 'congestionIndex' ? +(p.value * 100).toFixed(1) : p.value,
    lower: metric === 'congestionIndex' ? +(p.lower * 100).toFixed(1) : p.lower,
    band: metric === 'congestionIndex' ? +((p.upper - p.lower) * 100).toFixed(1) : +(p.upper - p.lower).toFixed(2),
  })) || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold">Congestion Prediction</h1>
        <p className="text-sm text-muted">Transparent statistical forecasting over recorded simulation history. The method is always stated — no unexplained “AI”.</p>
      </div>

      <Section title="Forecast settings">
        <div className="grid gap-3 sm:grid-cols-4">
          <div><label className="label">Method</label><select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>{METHODS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</select></div>
          <div><label className="label">Metric</label><select className="input" value={metric} onChange={(e) => setMetric(e.target.value)}>{METRICS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</select></div>
          <div><label className="label">Horizon (s)</label><input type="number" className="input" value={horizon} min={20} max={1800} onChange={(e) => setHorizon(+e.target.value)} /></div>
          <div className="flex items-end"><button onClick={run} disabled={busy} className="btn-primary w-full">{busy ? <Spinner /> : <><Play size={15} /> Forecast</>}</button></div>
        </div>
        {err && <p className="mt-2 text-xs text-moderate">{err} — let the simulation run a little to gather history, then retry.</p>}
      </Section>

      {res ? (
        <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <Section title="Forecast">
            <ResponsiveContainer width="100%" height={320}>
              <ComposedChart data={chartData} margin={{ left: -10, right: 10, top: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                <XAxis dataKey="t" tick={{ fill: '#A8A0AE', fontSize: 11 }} tickFormatter={(v) => `+${v}s`} />
                <YAxis tick={{ fill: '#A8A0AE', fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area dataKey="lower" stackId="band" stroke="none" fill="transparent" />
                <Area dataKey="band" stackId="band" stroke="none" fill="#7546A6" fillOpacity={0.18} name="uncertainty" />
                <Line dataKey="value" stroke="#A78BFA" strokeWidth={2.5} dot={false} name={metric} />
              </ComposedChart>
            </ResponsiveContainer>
          </Section>
          <div className="space-y-4">
            <Section title="Summary">
              <div className="space-y-2 text-sm">
                <Row k="Method" v={METHODS.find((m) => m.key === res.method)?.label.split(' (')[0]} />
                <Row k="History samples" v={res.historySamples} />
                <Row k="Horizon" v={`${res.horizonSec}s`} />
                <Row k="Expected peak" v={`${metric === 'congestionIndex' ? Math.round(res.expectedPeak.value * 100) + '%' : res.expectedPeak.value} @ +${res.expectedPeak.offsetSec}s`} />
              </div>
            </Section>
            <div className="card card-pad text-xs leading-relaxed text-muted">
              <div className="mb-1 font-medium text-warm">Methodology</div>
              {res.methodology}
            </div>
          </div>
        </div>
      ) : <Empty title="No forecast yet" hint="Choose a method and metric, then run a forecast." />}
    </div>
  );
}

function Row({ k, v }) { return <div className="flex justify-between border-b border-black/10 pb-1.5"><span className="text-muted">{k}</span><span className="font-mono text-warm">{v}</span></div>; }
