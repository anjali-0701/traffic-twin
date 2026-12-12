import { useMemo, useState } from 'react';
import { BellRing, AlertTriangle, Ban, PowerOff, Siren, Filter } from 'lucide-react';
import { useSim } from '../context/SimContext.jsx';
import { Section, Empty } from '../components/ui.jsx';

const ICONS = { accident: AlertTriangle, 'road-closure': Ban, 'signal-failure': PowerOff, emergency: Siren };
const SEV_COLOR = { critical: 'critical', warning: 'heavy', info: 'smooth' };

export default function Alerts() {
  const { incidents } = useSim();
  const [sev, setSev] = useState('all');

  const filtered = useMemo(
    () => incidents.filter((i) => sev === 'all' || i.severity === sev),
    [incidents, sev],
  );
  const counts = useMemo(() => {
    const c = { critical: 0, warning: 0, info: 0 };
    for (const i of incidents) c[i.severity] = (c[i.severity] || 0) + 1;
    return c;
  }, [incidents]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold">Alert Management</h1>
        <p className="text-sm text-muted">Alerts are generated from real simulation events (accidents, closures, signal failures, emergencies) and congestion thresholds — never random.</p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {['critical', 'warning', 'info'].map((s) => (
          <button key={s} onClick={() => setSev(sev === s ? 'all' : s)}
            className={`card card-pad text-left transition ${sev === s ? 'ring-1 ring-lavender/60' : ''}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wide text-muted">{s}</span>
              <span className={`dot bg-lvl-${SEV_COLOR[s]}`} />
            </div>
            <div className="stat-value mt-2">{counts[s] || 0}</div>
          </button>
        ))}
      </div>

      <Section title="Incident feed" right={
        <button onClick={() => setSev('all')} className="chip bg-white/5 text-muted"><Filter size={12} /> {sev}</button>
      }>
        {filtered.length ? (
          <div className="space-y-2">
            {filtered.map((inc) => {
              const Icon = ICONS[inc.type] || BellRing;
              const color = SEV_COLOR[inc.severity] || 'smooth';
              return (
                <div key={inc.id} className="flex items-start gap-3 rounded-xl border border-white/5 bg-black/20 p-3">
                  <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-lvl-${color}`} style={{ opacity: 0.9 }}>
                    <Icon size={16} className="text-obsidian" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-warm">{inc.message}</span>
                      <span className={`chip shrink-0 lvl-${color}`} style={{ background: 'rgba(255,255,255,0.06)' }}>{inc.severity}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted">{inc.type}{inc.nodeId ? ` · node ${inc.nodeId}` : ''} · sim t={inc.at}s</div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : <Empty title="No alerts" hint="The network is clear. Trigger a scenario to generate incidents." />}
      </Section>
    </div>
  );
}
