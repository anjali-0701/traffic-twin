/** ControlPanel — Start / Pause / Resume / Reset, speed and traffic volume. */
import { Play, Pause, RotateCcw, SkipForward } from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext.jsx';
import InfoDot from '../common/InfoDot.jsx';

export default function ControlPanel() {
  const { running, speed, volume, controls, simTime } = useSimulation();
  const started = simTime > 0;

  return (
    <div>
      <div className="controls">
        {!started && !running && (
          <button className="btn btn-teal" onClick={controls.start} title="Begin the simulation">
            <Play size={15} /> Start
          </button>
        )}
        {running && (
          <button className="btn btn-gold" onClick={controls.pause} title="Freeze all vehicles and signals">
            <Pause size={15} /> Pause
          </button>
        )}
        {!running && started && (
          <button className="btn btn-teal" onClick={controls.resume} title="Continue from where you paused">
            <SkipForward size={15} /> Resume
          </button>
        )}
        <button className="btn" onClick={() => controls.reset()} title="Clear vehicles and incidents and restart from the same initial conditions">
          <RotateCcw size={15} /> Reset
        </button>
      </div>

      <div className="range-row">
        <span>Simulation speed <InfoDot text="How fast simulated time runs compared to real time." /></span>
        <b>{speed}×</b>
      </div>
      <input type="range" min="0.25" max="4" step="0.25" value={speed}
        onChange={(e) => controls.setSpeed(Number(e.target.value))} />

      <div className="range-row" style={{ marginTop: 14 }}>
        <span>Traffic volume <InfoDot text="How many vehicles enter the city. Higher volume means more congestion." /></span>
      </div>
      <div className="segment">
        {['low', 'medium', 'high'].map((v) => (
          <button key={v} className={volume === v ? 'active' : ''} onClick={() => controls.setVolume(v)}>
            {v[0].toUpperCase() + v.slice(1)}
          </button>
        ))}
      </div>
    </div>
  );
}
