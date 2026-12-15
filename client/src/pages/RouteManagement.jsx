import { useState, useMemo } from 'react';
import { Route as RouteIcon, MapPin, Flag, GitCompare } from 'lucide-react';
import { useSim } from '../context/SimContext.jsx';
import { SimAPI } from '../services/api.js';
import NetworkMap2D from '../components/NetworkMap2D.jsx';
import { Section, Spinner, Empty, LevelBadge } from '../components/ui.jsx';
import { fmt, fmtTime, LEVEL_COLORS } from '../lib/format.js';

const MODES = [
  { key: 'fastest', label: 'Fastest (free-flow)' },
  { key: 'shortest', label: 'Shortest distance' },
  { key: 'congestion', label: 'Congestion-aware (live)' },
];

export default function RouteManagement() {
  const { network, metrics, selected, setSelected } = useSim();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [mode, setMode] = useState('congestion');
  const [route, setRoute] = useState(null);
  const [compare, setCompare] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const nodes = useMemo(() => (network?.nodes || []).filter((n) => n.isIntersection).map((n) => n.id), [network]);
  const linkStats = metrics?.linkStats || {};

  const useSelectedAs = (which) => { if (selected.nodeId) (which === 'from' ? setFrom : setTo)(selected.nodeId); };

  const run = async () => {
    if (!from || !to) { setErr('Pick an origin and destination intersection.'); return; }
    setBusy(true); setErr(''); setRoute(null); setCompare(null);
    try {
      const r = await SimAPI.route({ from, to, mode });
      if (!r.ok) setErr(r.error); else setRoute(r);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const runCompare = async () => {
    if (!from || !to) { setErr('Pick an origin and destination intersection.'); return; }
    setBusy(true); setErr(''); setRoute(null);
    try { setCompare(await SimAPI.route({ from, to, compare: true })); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const routeLinks = route?.links || compare?.[mode]?.links || null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold">Route Management</h1>
        <p className="text-sm text-muted">Real Dijkstra/A* routing over the live graph. Congestion-aware routing uses current simulation speeds and avoids closed roads.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
        <div className="space-y-4">
          <Section title="Plan a route">
            <div className="space-y-3">
              <div>
                <label className="label flex items-center justify-between">Origin <button onClick={() => useSelectedAs('from')} className="text-[10px] text-lavender">use selected</button></label>
                <select className="input" value={from} onChange={(e) => setFrom(e.target.value)}>
                  <option value="">Select intersection…</option>
                  {nodes.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <div>
                <label className="label flex items-center justify-between">Destination <button onClick={() => useSelectedAs('to')} className="text-[10px] text-lavender">use selected</button></label>
                <select className="input" value={to} onChange={(e) => setTo(e.target.value)}>
                  <option value="">Select intersection…</option>
                  {nodes.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Mode</label>
                <select className="input" value={mode} onChange={(e) => setMode(e.target.value)}>
                  {MODES.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
                </select>
              </div>
              <div className="flex gap-2">
                <button onClick={run} disabled={busy} className="btn-primary flex-1">{busy ? <Spinner /> : <><RouteIcon size={15} /> Route</>}</button>
                <button onClick={runCompare} disabled={busy} className="btn-ghost"><GitCompare size={15} /> Compare</button>
              </div>
              {err && <p className="text-xs text-critical">{err}</p>}
              <p className="text-[11px] text-muted">Tip: click intersections on the map, then “use selected”.</p>
            </div>
          </Section>

          {route && (
            <Section title="Route details">
              <div className="space-y-2 text-sm">
                <Row k="Distance" v={`${fmt(route.distanceKm, 2)} km`} />
                <Row k="Est. time" v={fmtTime(route.estimatedTimeSec)} />
                <Row k="Free-flow time" v={fmtTime(route.freeFlowTimeSec)} />
                <Row k="Links" v={route.links.length} />
                <div className="pt-1">
                  <div className="label">Congestion exposure (m)</div>
                  <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-black/5">
                    {['smooth', 'moderate', 'heavy', 'critical', 'empty'].map((lvl) => {
                      const tot = Object.values(route.congestionExposureM).reduce((a, b) => a + b, 0) || 1;
                      return <div key={lvl} style={{ width: `${(route.congestionExposureM[lvl] || 0) / tot * 100}%`, background: LEVEL_COLORS[lvl] }} />;
                    })}
                  </div>
                </div>
              </div>
            </Section>
          )}

          {compare && (
            <Section title="Mode comparison">
              <table className="w-full text-xs">
                <thead className="text-left text-muted"><tr><th className="py-1">Mode</th><th>Dist</th><th>Time</th></tr></thead>
                <tbody>
                  {MODES.map((m) => {
                    const r = compare[m.key];
                    return <tr key={m.key} className="border-t border-black/10">
                      <td className="py-1.5">{m.label.split(' ')[0]}</td>
                      <td className="font-mono">{r?.ok ? `${fmt(r.distanceKm, 2)}km` : '—'}</td>
                      <td className="font-mono">{r?.ok ? fmtTime(r.estimatedTimeSec) : '—'}</td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </Section>
          )}
        </div>

        <Section title="Network & route">
          <NetworkMap2D network={network} linkStats={linkStats} selected={selected} onSelect={setSelected} routeLinks={routeLinks} height={560} />
        </Section>
      </div>
    </div>
  );
}

function Row({ k, v }) { return <div className="flex justify-between border-b border-black/10 pb-1.5"><span className="text-muted">{k}</span><span className="font-mono text-warm">{v}</span></div>; }
