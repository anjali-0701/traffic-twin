import { useEffect, useState } from 'react';
import {
  Car, Flame, Clock, Zap, AlertTriangle, Ban, PowerOff, Siren, Layers3, CheckCircle2,
} from 'lucide-react';
import { useSim } from '../context/SimContext.jsx';
import { SimAPI } from '../services/api.js';
import NetworkMap2D from '../components/NetworkMap2D.jsx';
import { Section, StatCard, Spinner } from '../components/ui.jsx';
import { fmt } from '../lib/format.js';

const ICONS = {
  normal: Car, heavy: Flame, peak: Clock, surge: Zap, accident: AlertTriangle,
  closure: Ban, signal_failure: PowerOff, emergency: Siren, disruption: Layers3,
};

export default function ScenarioLab() {
  const { network, metrics, scenario, selected, setSelected, signalStateRef } = useSim();
  const [scenarios, setScenarios] = useState([]);
  const [busy, setBusy] = useState(null);
  const [result, setResult] = useState(null);
  const [baseline, setBaseline] = useState(null);

  useEffect(() => { SimAPI.scenarios().then((d) => setScenarios(d.scenarios || [])).catch(() => {}); }, []);

  const apply = async (key) => {
    setBusy(key); setResult(null);
    if (!baseline && metrics) setBaseline({ ...metrics });
    try {
      const body = { name: key };
      if ((key === 'accident' || key === 'closure') && selected.linkId) body.linkId = selected.linkId;
      if (key === 'signal_failure' && selected.nodeId) body.nodeId = selected.nodeId;
      const r = await SimAPI.applyScenario(body);
      setResult(r);
    } catch (e) { setResult({ ok: false, error: e.message }); } finally { setBusy(null); }
  };

  const linkStats = metrics?.linkStats || {};
  const delta = (field) => (baseline && metrics ? metrics[field] - baseline[field] : null);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold">Scenario Lab</h1>
        <p className="text-sm text-muted">Each scenario mutates the real simulation — demand, incidents, signals — then congestion emerges from the physics. Select a road/intersection first to target accidents, closures or signal failures.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {scenarios.map((s) => {
          const Icon = ICONS[s.key] || Car;
          const active = scenario === s.key;
          return (
            <button key={s.key} onClick={() => apply(s.key)} disabled={busy}
              className={`card card-pad text-left transition hover:border-lavender/40 ${active ? 'ring-1 ring-lavender/60' : ''}`}>
              <div className="flex items-center justify-between">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-violet/15 text-lavender"><Icon size={19} /></div>
                {active && <span className="chip bg-jade/15 text-jade"><CheckCircle2 size={13} /> active</span>}
                {busy === s.key && <Spinner />}
              </div>
              <div className="mt-3 font-display font-semibold">{s.label}</div>
              <div className="mt-1 text-xs text-muted">Demand ≈ {s.density}x baseline</div>
            </button>
          );
        })}
      </div>

      {result && (
        <div className={`rounded-xl border px-4 py-3 text-sm ${result.ok ? 'border-jade/30 bg-jade/10 text-jade' : 'border-critical/30 bg-critical/10 text-critical'}`}>
          {result.ok ? (
            <div>
              <div className="font-medium">Applied: {result.label}</div>
              <ul className="mt-1 list-disc pl-5 text-xs opacity-90">{result.actions?.map((a, i) => <li key={i}>{a}</li>)}</ul>
            </div>
          ) : <span>{result.error}</span>}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <Section title="Live network" right={<span className="text-xs text-muted">colour = live congestion</span>}>
          <NetworkMap2D network={network} linkStats={linkStats} selected={selected} onSelect={setSelected}
            signalStates={signalStateRef?.current} height={420} />
        </Section>

        <div className="space-y-4">
          <Section title="Live vs. baseline">
            {baseline ? (
              <div className="space-y-3 text-sm">
                <CompareRow label="Vehicles" cur={metrics?.vehicles} d={delta('vehicles')} />
                <CompareRow label="Avg speed (km/h)" cur={fmt(metrics?.avgSpeedKmh, 1)} d={delta('avgSpeedKmh')} invert />
                <CompareRow label="Congestion %" cur={metrics ? Math.round(metrics.congestionIndex * 100) : '—'} d={delta('congestionIndex') != null ? Math.round(delta('congestionIndex') * 100) : null} />
                <CompareRow label="Avg wait (s)" cur={fmt(metrics?.avgWaitSec, 1)} d={delta('avgWaitSec')} />
                <CompareRow label="Incidents" cur={metrics?.activeIncidents} d={delta('activeIncidents')} />
                <button onClick={() => setBaseline({ ...metrics })} className="btn-ghost w-full">Reset baseline to now</button>
              </div>
            ) : <p className="text-xs text-muted">Apply a scenario to capture a baseline, then watch the deltas evolve.</p>}
          </Section>
          <StatCard icon={Siren} label="Active scenario" value={scenario} />
        </div>
      </div>
    </div>
  );
}

function CompareRow({ label, cur, d, invert }) {
  const worse = invert ? d < 0 : d > 0;
  const color = d == null || d === 0 ? 'text-muted' : worse ? 'text-critical' : 'text-jade';
  return (
    <div className="flex items-center justify-between border-b border-black/10 pb-2">
      <span className="text-muted">{label}</span>
      <span className="flex items-center gap-2">
        <span className="font-mono text-warm">{cur}</span>
        {d != null && d !== 0 && <span className={`font-mono text-xs ${color}`}>{d > 0 ? '+' : ''}{typeof d === 'number' ? d.toFixed(1) : d}</span>}
      </span>
    </div>
  );
}
