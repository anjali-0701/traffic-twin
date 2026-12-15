import { useEffect, useState } from 'react';
import { Search, MapPin, Download, Save, Trash2, Layers, AlertCircle } from 'lucide-react';
import { useSim } from '../context/SimContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { GeoAPI } from '../services/api.js';
import NetworkMap2D from '../components/NetworkMap2D.jsx';
import { Section, Spinner, SourceBadge, LevelBadge, Empty } from '../components/ui.jsx';
import { fmt } from '../lib/format.js';

export default function GeoTwin() {
  const { network, metrics, selected, setSelected, signalStateRef } = useSim();
  const { user } = useAuth();
  const [q, setQ] = useState('Bengaluru');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchWarn, setSearchWarn] = useState('');
  const [loadingArea, setLoadingArea] = useState(false);
  const [notice, setNotice] = useState(null);
  const [areas, setAreas] = useState([]);

  const linkStats = metrics?.linkStats || {};

  useEffect(() => { if (user) GeoAPI.listAreas().then((d) => setAreas(d.areas || [])).catch(() => {}); }, [user]);

  const doSearch = async (e) => {
    e?.preventDefault();
    setSearching(true); setSearchWarn('');
    try {
      const d = await GeoAPI.search(q);
      setResults(d.results || []);
      if (d.warning) setSearchWarn(d.warning);
    } catch (e2) { setSearchWarn(e2.message); } finally { setSearching(false); }
  };

  const loadArea = async (cand) => {
    setLoadingArea(true); setNotice(null);
    try {
      const d = await GeoAPI.extract({ bbox: cand.bbox, areaName: cand.name });
      setNotice({
        type: d.apiError || d.source === 'sample' ? 'warn' : 'ok',
        text: d.warning || `Loaded ${d.network.meta.stats.links} roads · ${d.network.meta.stats.lengthKm} km · ${d.network.meta.stats.intersections} intersections`,
        attribution: d.attribution,
      });
      // network arrives via socket (sim:network); no local set needed
    } catch (e2) {
      setNotice({ type: 'error', text: e2.message });
    } finally { setLoadingArea(false); }
  };

  const save = async () => {
    if (!network) return;
    try {
      await GeoAPI.saveArea({
        name: network.meta.area || 'Saved area', source: network.meta.source,
        bbox: network.bbox, center: network.meta.center, network,
      });
      const d = await GeoAPI.listAreas(); setAreas(d.areas || []);
      setNotice({ type: 'ok', text: 'Area saved.' });
    } catch (e2) { setNotice({ type: 'error', text: e2.message }); }
  };

  const selLink = selected.linkId && network?.links.find((l) => l.id === selected.linkId);
  const selNode = selected.nodeId && network?.nodes.find((n) => n.id === selected.nodeId);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold">Geographic Twin</h1>
        <p className="text-sm text-muted">Search a real place, load its OpenStreetMap road network, and feed it to the live simulation.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        {/* left panel */}
        <div className="space-y-4">
          <Section title="Find an area">
            <form onSubmit={doSearch} className="flex gap-2">
              <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="City, locality, area…" />
              <button className="btn-primary px-3" disabled={searching}>{searching ? <Spinner /> : <Search size={16} />}</button>
            </form>
            {searchWarn && <p className="mt-2 flex items-start gap-1.5 text-[11px] text-moderate"><AlertCircle size={13} className="mt-0.5 shrink-0" />{searchWarn}</p>}
            <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
              {results.map((r, i) => (
                <button key={i} onClick={() => loadArea(r)} disabled={loadingArea}
                  className="w-full rounded-xl border border-black/10 bg-black/5 p-3 text-left text-sm transition hover:border-lavender/40 hover:bg-black/5">
                  <div className="flex items-start gap-2">
                    <MapPin size={14} className="mt-0.5 shrink-0 text-lavender" />
                    <span className="line-clamp-2 text-warm">{r.name}</span>
                  </div>
                </button>
              ))}
              {!results.length && !searching && <Empty title="Search to begin" hint="Try “Indiranagar, Bengaluru”." />}
            </div>
          </Section>

          {user && (
            <Section title="Saved areas" right={<Save size={15} className="text-muted" />}>
              <button onClick={save} disabled={!network} className="btn-ghost mb-3 w-full"><Save size={15} /> Save current area</button>
              <div className="space-y-2">
                {areas.map((a) => (
                  <div key={a._id} className="flex items-center justify-between rounded-xl border border-black/10 bg-black/5 p-2.5 text-sm">
                    <button className="min-w-0 text-left" onClick={() => GeoAPI.loadArea(a._id)}>
                      <div className="truncate text-warm">{a.name}</div>
                      <div className="text-[11px] text-muted">{a.stats?.lengthKm} km · {a.source}</div>
                    </button>
                    <button onClick={async () => { await GeoAPI.deleteArea(a._id); setAreas((x) => x.filter((y) => y._id !== a._id)); }}
                      className="rounded-lg p-1.5 text-muted hover:text-critical"><Trash2 size={14} /></button>
                  </div>
                ))}
                {!areas.length && <p className="text-xs text-muted">No saved areas yet.</p>}
              </div>
            </Section>
          )}
        </div>

        {/* map */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers size={16} className="text-lavender" />
              <span className="text-sm font-medium">{network?.meta?.area || 'Network map'}</span>
              <SourceBadge source={network?.meta?.source} />
            </div>
            {network && <span className="text-xs text-muted">{fmt(network.meta.stats.links)} roads · {fmt(network.meta.stats.lengthKm, 1)} km · {fmt(network.meta.stats.intersections)} intersections</span>}
          </div>

          {notice && (
            <div className={`rounded-xl border px-3 py-2 text-xs ${notice.type === 'error' ? 'border-critical/30 bg-critical/10 text-critical' : notice.type === 'warn' ? 'border-moderate/30 bg-moderate/10 text-moderate' : 'border-jade/30 bg-jade/10 text-jade'}`}>
              {notice.text}{notice.attribution && <div className="mt-1 opacity-70">{notice.attribution}</div>}
            </div>
          )}
          {loadingArea && <div className="card card-pad"><Spinner label="Fetching OpenStreetMap roads & building the network…" /></div>}

          <NetworkMap2D
            network={network} linkStats={linkStats} selected={selected} onSelect={setSelected}
            signalStates={signalStateRef?.current} height={520}
          />

          {(selLink || selNode) && (
            <Section title={selLink ? 'Selected road' : 'Selected intersection'}>
              {selLink && (
                <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <Field label="Name" value={selLink.name || selLink.roadClass} />
                  <Field label="Class" value={selLink.roadClass} />
                  <Field label="Lanes" value={selLink.lanes} />
                  <Field label="One-way" value={selLink.oneway ? 'Yes' : 'No'} />
                  <Field label="Length" value={`${fmt(selLink.length)} m`} />
                  <Field label="Speed limit" value={`${fmt(selLink.maxspeedMs * 3.6)} km/h`} />
                  <Field label="Vehicles" value={fmt(linkStats[selLink.id]?.count)} />
                  <div><div className="label">Status</div><LevelBadge level={linkStats[selLink.id]?.level || 'empty'} /></div>
                </div>
              )}
              {selNode && (
                <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <Field label="Node" value={selNode.id} />
                  <Field label="Type" value={selNode.signalized ? 'Signalised' : 'Unsignalised'} />
                  <Field label="Latitude" value={fmt(selNode.lat, 5)} />
                  <Field label="Longitude" value={fmt(selNode.lon, 5)} />
                </div>
              )}
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }) {
  return <div><div className="label">{label}</div><div className="font-mono text-warm">{value}</div></div>;
}
