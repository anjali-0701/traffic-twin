/** Signals — view every signal, switch Manual/Smart, edit manual green times. */
import { useState } from 'react';
import { Cpu, SlidersHorizontal } from 'lucide-react';
import Panel from '../components/common/Panel.jsx';
import { useSimulation } from '../context/SimulationContext.jsx';
import { nodeName } from '../utils/names.js';

const COLOR = { green: 'var(--teal)', yellow: 'var(--warn)', red: 'var(--danger)' };

function Light({ state, label }) {
  return (
    <span className="row" style={{ gap: 6 }}>
      <span className="dot" style={{ background: COLOR[state], boxShadow: `0 0 10px ${COLOR[state]}` }} />
      <span className="muted" style={{ fontSize: 12 }}>{label}</span>
    </span>
  );
}

export default function Signals() {
  const { signals, signalMode, setSignalMode, setTiming } = useSimulation();
  const [sel, setSel] = useState('');
  const cur = signals.find((s) => s.nodeId === (sel || signals[0]?.nodeId));
  const [draft, setDraft] = useState({});
  const ns = draft.NS ?? cur?.green.NS;
  const ew = draft.EW ?? cur?.green.EW;

  return (
    <div className="page">
      <div className="grid cols-2">
        <Panel eyebrow="Mode" title="Signal control mode" icon={Cpu}>
          <div className="segment">
            <button className={signalMode === 'manual' ? 'active' : ''} onClick={() => setSignalMode('manual')}>Manual</button>
            <button className={signalMode === 'smart' ? 'active' : ''} onClick={() => setSignalMode('smart')}>Smart</button>
          </div>
          <p className="hint mt">
            {signalMode === 'smart'
              ? 'Smart: green time is set from live queue lengths, empty approaches are skipped, and a green ends early once its queue clears.'
              : 'Manual: each direction gets a fixed green time that you set.'}
          </p>
          {cur && (
            <div className="mt">
              <div className="field">
                <label>Intersection</label>
                <select value={cur.nodeId} onChange={(e) => { setSel(e.target.value); setDraft({}); }}>
                  {signals.map((s) => <option key={s.nodeId} value={s.nodeId}>{nodeName(s.nodeId)}</option>)}
                </select>
              </div>
              <div className="row mb"><Light state={cur.ns} label="North–South" /><Light state={cur.ew} label="East–West" /></div>
              <div className="range-row"><span>North–South green</span><b>{ns}s</b></div>
              <input type="range" min="6" max="26" value={ns} onChange={(e) => setDraft({ ...draft, NS: Number(e.target.value) })} />
              <div className="range-row" style={{ marginTop: 10 }}><span>East–West green</span><b>{ew}s</b></div>
              <input type="range" min="6" max="26" value={ew} onChange={(e) => setDraft({ ...draft, EW: Number(e.target.value) })} />
              <button className="btn btn-primary mt" disabled={signalMode === 'smart'}
                onClick={() => { setTiming(cur.nodeId, ns, ew); setDraft({}); }}
                title={signalMode === 'smart' ? 'Switch to Manual mode to set timings' : 'Apply these timings'}>
                <SlidersHorizontal size={15} /> Apply timing
              </button>
              <p className="hint mt">Why: {cur.reason}</p>
            </div>
          )}
        </Panel>

        <Panel eyebrow="All intersections" title="Signal states">
          <div style={{ maxHeight: 560, overflow: 'auto' }}>
            {signals.map((s) => (
              <div key={s.nodeId} className="item" style={{ cursor: 'pointer' }} onClick={() => { setSel(s.nodeId); setDraft({}); }}>
                <b style={{ width: 34 }}>{nodeName(s.nodeId)}</b>
                <div className="item-main"><Light state={s.ns} label="NS" /> <Light state={s.ew} label="EW" /></div>
                <span className="badge">{s.timer}s</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
