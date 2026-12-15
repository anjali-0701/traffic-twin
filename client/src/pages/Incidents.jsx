/** Incidents — create an incident on a chosen road, watch its effect, resolve it. */
import { useState } from 'react';
import { CarFront, Ban, Wrench, TrendingUp, TriangleAlert, CheckCircle2 } from 'lucide-react';
import Panel from '../components/common/Panel.jsx';
import { useSimulation } from '../context/SimulationContext.jsx';
import { edgeName } from '../utils/names.js';

const TYPES = [
  { key: 'accident', label: 'Road accident', icon: CarFront, color: 'var(--danger)', needsRoad: true, desc: 'Blocks the lane; vehicles queue behind it.' },
  { key: 'closure', label: 'Road closure', icon: Ban, color: 'var(--gold)', needsRoad: true, desc: 'Closes the road; vehicles reroute around it.' },
  { key: 'breakdown', label: 'Vehicle breakdown', icon: Wrench, color: 'var(--warn)', needsRoad: true, desc: 'A stalled vehicle blocks the lane.' },
  { key: 'surge', label: 'Traffic surge', icon: TrendingUp, color: 'var(--purple)', needsRoad: false, desc: 'More vehicles enter the city for 90 seconds.' },
];

export default function Incidents() {
  const { network, incidents, metrics, createIncident, resolveIncident } = useSimulation();
  const [type, setType] = useState('accident');
  const [edgeId, setEdgeId] = useState('');
  const [severity, setSeverity] = useState('medium');
  const def = TYPES.find((t) => t.key === type);
  const roads = network.edges.filter((e) => e.axis === 'H' || e.axis === 'V');

  const submit = () => {
    const road = edgeId || roads[0].id;
    createIncident({ type, edgeId: def.needsRoad ? road : undefined, severity }).catch(() => {});
  };

  return (
    <div className="page">
      <div className="grid cols-2">
        <Panel eyebrow="Create" title="New incident" icon={TriangleAlert}>
          <div className="field">
            <label>Incident type</label>
            <div className="segment" style={{ flexWrap: 'wrap' }}>
              {TYPES.map((t) => (
                <button key={t.key} className={type === t.key ? 'active' : ''} onClick={() => setType(t.key)}>{t.label}</button>
              ))}
            </div>
            <span className="hint">{def.desc}</span>
          </div>
          {def.needsRoad && (
            <div className="field">
              <label>Road segment (from → to intersection)</label>
              <select value={edgeId || roads[0].id} onChange={(e) => setEdgeId(e.target.value)}>
                {roads.map((e) => <option key={e.id} value={e.id}>{edgeName(e.id)}</option>)}
              </select>
              <span className="hint">Intersections are named by column letter and row number, e.g. C3.</span>
            </div>
          )}
          <div className="field">
            <label>Severity</label>
            <div className="segment">
              {['medium', 'high'].map((s) => (
                <button key={s} className={severity === s ? 'active' : ''} onClick={() => setSeverity(s)}>{s}</button>
              ))}
            </div>
          </div>
          <button className="btn btn-danger" onClick={submit}>Activate incident</button>
        </Panel>

        <Panel eyebrow="Active" title={`Incidents (${incidents.length})`}>
          {incidents.length === 0 && <p className="muted">No active incidents. Traffic is flowing normally.</p>}
          {incidents.map((i) => {
            const t = TYPES.find((x) => x.key === i.type);
            const Icon = t.icon;
            return (
              <div key={i.id} className="item">
                <div className="item-icon" style={{ background: 'rgba(255,255,255,0.06)', color: t.color }}><Icon size={19} /></div>
                <div className="item-main">
                  <div className="item-title">{i.label}</div>
                  <div className="item-sub">
                    {i.edgeId ? `On ${edgeName(i.edgeId)} · ` : 'City-wide · '}
                    {i.ageSec}s ago{i.remainingSec != null ? ` · ends in ${i.remainingSec}s` : ''}
                  </div>
                </div>
                <button className="btn btn-sm" onClick={() => resolveIncident(i.id)}><CheckCircle2 size={14} /> Resolve</button>
              </div>
            );
          })}
          {metrics && (
            <div className="mt">
              <div className="mini-stat"><span className="k">Resulting congestion</span><span className="v" style={{ color: metrics.congestionColor }}>{metrics.congestionLevel}</span></div>
              <div className="mini-stat"><span className="k">Queued vehicles</span><span className="v">{metrics.totalQueue}</span></div>
              <div className="mini-stat"><span className="k">Average speed</span><span className="v">{metrics.avgSpeedKmh} km/h</span></div>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
