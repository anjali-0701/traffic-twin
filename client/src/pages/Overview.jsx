/** Overview — headline metrics from the live simulation + a quick-start. */
import { Link } from 'react-router-dom';
import { Car, Gauge, Flame, TriangleAlert, Timer, Zap, Play } from 'lucide-react';
import StatCard from '../components/common/StatCard.jsx';
import Panel from '../components/common/Panel.jsx';
import { useSimulation } from '../context/SimulationContext.jsx';

export default function Overview() {
  const { metrics, simTime, signalMode, volume, incidents, running } = useSimulation();
  if (!metrics) return <div className="page muted">Waiting for first simulation update…</div>;

  return (
    <div className="page">
      <div className="mb">
        <h1 className="gradient-text" style={{ fontSize: 34, maxWidth: 720 }}>
          A living 3D model of a city's traffic.
        </h1>
        <p className="muted" style={{ maxWidth: 680, lineHeight: 1.6 }}>
          Traffic Twin simulates vehicles, signals and incidents on a simulated road grid, then
          shows how smart signal timing can reduce waiting and congestion. Every number below
          comes from the running simulation.
        </p>
        <div className="row mt">
          <Link to="/live" className="btn btn-primary"><Play size={16} /> Open Live Simulation</Link>
          <Link to="/help" className="btn">How it works</Link>
        </div>
      </div>

      <div className="grid cols-3">
        <StatCard icon={Car} label="Vehicles on the road" value={metrics.vehicleCount} accent="var(--purple)" />
        <StatCard icon={Gauge} label="Average speed" value={metrics.avgSpeedKmh} unit="km/h" />
        <StatCard icon={Flame} label="Congestion level" value={metrics.congestionLevel}
          sub={`Index ${metrics.congestionIndex}/100`} accent={metrics.congestionColor} />
        <StatCard icon={TriangleAlert} label="Active incidents" value={metrics.activeIncidents} accent="var(--danger)" />
        <StatCard icon={Timer} label="Average waiting time" value={metrics.avgWaitSec} unit="s" accent="var(--gold)" />
        <StatCard icon={Zap} label="Network efficiency" value={metrics.efficiency} unit="%" sub="Higher is better" />
      </div>

      <div className="grid cols-2 mt">
        <Panel eyebrow="Status" title="Simulation state">
          <div className="mini-stat"><span className="k">State</span><span className="v">{running ? 'Running' : 'Paused'}</span></div>
          <div className="mini-stat"><span className="k">Simulated time</span><span className="v">{Math.floor(simTime)} s</span></div>
          <div className="mini-stat"><span className="k">Traffic volume</span><span className="v" style={{ textTransform: 'capitalize' }}>{volume}</span></div>
          <div className="mini-stat"><span className="k">Signal mode</span><span className="v">{signalMode === 'smart' ? 'Smart' : 'Manual'}</span></div>
          <div className="mini-stat"><span className="k">Throughput</span><span className="v">{metrics.throughputPerMin} veh/min</span></div>
        </Panel>
        <Panel eyebrow="Recent activity" title="Incidents">
          {incidents.length === 0 ? (
            <p className="muted">No active incidents. Create one in Incident Management to see its effect.</p>
          ) : (
            incidents.map((i) => (
              <div key={i.id} className="mini-stat">
                <span className="k">{i.label}</span>
                <span className="v">{i.ageSec}s ago</span>
              </div>
            ))
          )}
        </Panel>
      </div>
    </div>
  );
}
