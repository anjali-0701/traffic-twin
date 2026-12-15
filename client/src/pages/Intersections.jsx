import { useEffect, useState, useMemo } from 'react';
import { Search, Sparkles, RotateCcw, PowerOff, Power } from 'lucide-react';
import { useSim } from '../context/SimContext.jsx';
import { SimAPI } from '../services/api.js';
import { Section, LevelBadge, Spinner, Empty } from '../components/ui.jsx';
import { fmt } from '../lib/format.js';

export default function Intersections() {
  const { selected, setSelected } = useSim();
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('vehicleCount');
  const [onlySignal, setOnlySignal] = useState(false);
  const [opt, setOpt] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () => SimAPI.intersections().then((d) => { if (alive) setRows(d.intersections || []); }).catch(() => {});
    load(); const t = setInterval(load, 2500);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const filtered = useMemo(() => {
    let r = rows;
    if (q) r = r.filter((x) => x.id.toLowerCase().includes(q.toLowerCase()));
    if (onlySignal) r = r.filter((x) => x.signalized);
    return [...r].sort((a, b) => (typeof b[sort] === 'number' ? b[sort] - a[sort] : 0));
  }, [rows, q, sort, onlySignal]);

  const selRow = rows.find((r) => r.id === selected.nodeId);

  const optimise = async (nodeId) => {
    setBusy(true); setOpt(null);
    try { setOpt(await SimAPI.optimise(nodeId)); } catch (e) { setOpt({ ok: false, error: e.message }); } finally { setBusy(false); }
  };
  const restore = async (nodeId) => { await SimAPI.restoreSignal(nodeId); setOpt(null); };
  const toggleFailure = async (row) => { await SimAPI.signalFailure(row.id, row.signal?.mode !== 'failed'); };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold">Intersection Management</h1>
        <p className="text-sm text-muted">Inspect, optimise and stress-test signals. Selecting an intersection focuses it on the map and 3D twin.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <Section
          title="Intersections"
          right={
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-muted"><input type="checkbox" checked={onlySignal} onChange={(e) => setOnlySignal(e.target.checked)} /> signalised</label>
              <select value={sort} onChange={(e) => setSort(e.target.value)} className="input w-auto py-1 text-xs">
                <option value="vehicleCount">Most vehicles</option>
                <option value="queueLength">Longest queue</option>
                <option value="avgWaitSec">Highest wait</option>
                <option value="connectedRoads">Most roads</option>
              </select>
            </div>
          }
        >
          <div className="mb-3 flex items-center gap-2">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input className="input pl-9" placeholder="Search by id…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          <div className="max-h-[520px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-plum/90 text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-2 py-2">ID</th><th className="px-2 py-2">Roads</th>
                  <th className="px-2 py-2">Veh</th><th className="px-2 py-2">Queue</th>
                  <th className="px-2 py-2">Wait</th><th className="px-2 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} onClick={() => setSelected({ nodeId: r.id, linkId: null })}
                    className={`cursor-pointer border-b border-black/10 transition hover:bg-black/5 ${selected.nodeId === r.id ? 'bg-violet/15' : ''}`}>
                    <td className="px-2 py-2 font-mono text-xs">{r.id}{r.signalized && <span className="ml-1 text-lavender">●</span>}</td>
                    <td className="px-2 py-2">{r.connectedRoads}</td>
                    <td className="px-2 py-2 font-mono">{r.vehicleCount}</td>
                    <td className="px-2 py-2 font-mono">{r.queueLength}</td>
                    <td className="px-2 py-2 font-mono">{fmt(r.avgWaitSec, 1)}s</td>
                    <td className="px-2 py-2"><LevelBadge level={r.congestion} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filtered.length && <Empty title="No intersections match" />}
          </div>
        </Section>

        <div className="space-y-4">
          <Section title="Selected intersection">
            {selRow ? (
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between"><span className="text-muted">ID</span><span className="font-mono">{selRow.id}</span></div>
                <div className="flex items-center justify-between"><span className="text-muted">Signalised</span><span>{selRow.signalized ? 'Yes' : 'No'}</span></div>
                <div className="flex items-center justify-between"><span className="text-muted">Connected roads</span><span className="font-mono">{selRow.connectedRoads}</span></div>
                <div className="flex items-center justify-between"><span className="text-muted">Vehicles / queue</span><span className="font-mono">{selRow.vehicleCount} / {selRow.queueLength}</span></div>
                <div className="flex items-center justify-between"><span className="text-muted">Avg wait</span><span className="font-mono">{fmt(selRow.avgWaitSec, 1)} s</span></div>
                {selRow.signal && (
                  <div className="rounded-xl border border-black/10 bg-black/5 p-3 text-xs">
                    <div className="mb-1 flex justify-between"><span className="text-muted">Mode</span><span className={selRow.signal.mode === 'failed' ? 'text-critical' : 'text-jade'}>{selRow.signal.mode}</span></div>
                    <div className="mb-1 flex justify-between"><span className="text-muted">Cycle</span><span className="font-mono">{selRow.signal.cycleLength}s</span></div>
                    <div className="flex justify-between"><span className="text-muted">Green split</span><span className="font-mono">{selRow.signal.greenDurations?.map((g) => Math.round(g)).join(' / ')}s</span></div>
                  </div>
                )}
                {selRow.signalized && (
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => optimise(selRow.id)} disabled={busy} className="btn-gold flex-1">{busy ? <Spinner /> : <><Sparkles size={15} /> Optimise</>}</button>
                    <button onClick={() => restore(selRow.id)} className="btn-ghost"><RotateCcw size={15} /></button>
                    <button onClick={() => toggleFailure(selRow)} className="btn-ghost" title="Toggle signal failure">
                      {selRow.signal?.mode === 'failed' ? <Power size={15} className="text-jade" /> : <PowerOff size={15} className="text-critical" />}
                    </button>
                  </div>
                )}
              </div>
            ) : <p className="text-xs text-muted">Select an intersection from the table.</p>}
          </Section>

          {opt && opt.ok && (
            <Section title="Optimisation result">
              <div className="space-y-2 text-xs">
                <Row k="Green before" v={`${opt.before.greenDurations.map((g) => Math.round(g)).join(' / ')} s`} />
                <Row k="Green after" v={`${opt.after.greenDurations.map((g) => Math.round(g)).join(' / ')} s`} gold />
                <Row k="Cycle before → after" v={`${opt.before.cycleLength}s → ${opt.after.cycleLength}s`} />
                <Row k="Est. delay reduction" v={`${opt.estimatedDelayReductionPct}%`} gold />
                <p className="pt-2 text-[11px] leading-relaxed text-muted">{opt.note}</p>
              </div>
            </Section>
          )}
          {opt && !opt.ok && <div className="rounded-xl border border-critical/30 bg-critical/10 px-3 py-2 text-xs text-critical">{opt.error}</div>}
        </div>
      </div>
    </div>
  );
}

function Row({ k, v, gold }) {
  return <div className="flex justify-between"><span className="text-muted">{k}</span><span className={`font-mono ${gold ? 'text-gold' : 'text-warm'}`}>{v}</span></div>;
}
