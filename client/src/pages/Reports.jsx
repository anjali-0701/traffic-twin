import { useState } from 'react';
import { FileText, Printer, Play } from 'lucide-react';
import { SimAPI } from '../services/api.js';
import { Section, Spinner, Empty, LevelBadge } from '../components/ui.jsx';
import { fmt } from '../lib/format.js';

const KINDS = [
  ['performance', 'Traffic Performance'],
  ['congestion', 'Congestion'],
  ['intersection', 'Intersection Performance'],
  ['scenario', 'Scenario Comparison'],
  ['optimisation', 'Signal Optimisation'],
  ['efficiency', 'Network Efficiency'],
  ['history', 'Simulation History'],
];

export default function Reports() {
  const [kind, setKind] = useState('performance');
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);

  const gen = async () => {
    setBusy(true);
    try { setReport(await SimAPI.report(kind)); } catch { setReport(null); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <h1 className="font-display text-2xl font-semibold">Report Centre</h1>
          <p className="text-sm text-muted">Generate print-ready reports from live network state and recorded history.</p>
        </div>
        <div className="flex items-center gap-2">
          <select className="input w-auto" value={kind} onChange={(e) => setKind(e.target.value)}>
            {KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <button onClick={gen} disabled={busy} className="btn-primary">{busy ? <Spinner /> : <><Play size={15} /> Generate</>}</button>
          {report && <button onClick={() => window.print()} className="btn-ghost"><Printer size={15} /> Print</button>}
        </div>
      </div>

      {report ? (
        <div className="card card-pad space-y-6 print:border-0 print:shadow-none">
          <header className="border-b border-black/10 pb-4">
            <div className="flex items-center gap-2 text-lavender"><FileText size={18} /><span className="text-xs uppercase tracking-widest">Traffic Twin Report</span></div>
            <h2 className="mt-2 font-display text-2xl font-semibold capitalize">{KINDS.find((k) => k[0] === report.kind)?.[1] || report.kind}</h2>
            <p className="text-sm text-muted">{report.area || 'Sample network'} · {report.source} · generated {new Date(report.generatedAt).toLocaleString()}</p>
          </header>

          <section>
            <h3 className="section-title mb-3">Key metrics</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Object.entries(report.summary).map(([k, v]) => (
                <div key={k} className="rounded-xl border border-black/10 bg-black/5 p-3">
                  <div className="text-[11px] uppercase tracking-wide text-muted">{k.replace(/([A-Z])/g, ' $1')}</div>
                  <div className="mt-1 font-mono text-lg text-warm">{typeof v === 'number' && k === 'congestionIndex' ? Math.round(v * 100) + '%' : fmt(v, k.includes('Speed') || k.includes('Wait') ? 1 : 0)}</div>
                </div>
              ))}
            </div>
          </section>

          {report.topCongestedLinks?.length > 0 && (
            <section>
              <h3 className="section-title mb-3">Most congested corridors</h3>
              <div className="space-y-2">
                {report.topCongestedLinks.slice(0, 6).map((l) => (
                  <div key={l.id} className="flex items-center justify-between rounded-lg border border-black/10 px-3 py-2 text-sm">
                    <span>{l.name}</span><span className="flex items-center gap-3"><span className="font-mono text-xs text-muted">{Math.round(l.speedRatio * 100)}% free-flow</span><LevelBadge level={l.level} /></span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="section-title mb-3">Findings</h3>
              <ul className="space-y-2 text-sm text-muted">{report.findings.map((f, i) => <li key={i} className="flex gap-2"><span className="text-lavender">›</span>{f}</li>)}</ul>
            </div>
            <div>
              <h3 className="section-title mb-3">Recommendations</h3>
              <ul className="space-y-2 text-sm text-muted">{report.recommendations.map((r, i) => <li key={i} className="flex gap-2"><span className="text-gold">›</span>{r}</li>)}</ul>
            </div>
          </section>
        </div>
      ) : <Empty title="No report generated" hint="Pick a report type and click Generate." />}
    </div>
  );
}
