import { useEffect, useState } from 'react';
import {
  Car, TrafficCone, Gauge, Activity, Timer, ArrowUpRight, AlertTriangle, HeartPulse, Waypoints,
} from 'lucide-react';
import {
  AreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, LineChart, Line, CartesianGrid,
} from 'recharts';
import { useSim } from '../context/SimContext.jsx';
import { SimAPI } from '../services/api.js';
import { StatCard, Section, LevelBadge, Empty } from '../components/ui.jsx';
import { CHART_COLORS, VEHICLE_COLORS, fmt } from '../lib/format.js';

const tooltipStyle = { background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.08)', color: '#1E2140', borderRadius: 12, fontSize: 12 };

export default function Dashboard() {
  const { metrics, incidents } = useSim();
  const [dash, setDash] = useState(null);

  useEffect(() => {
    let alive = true;
    const load = () => SimAPI.dashboard().then((d) => { if (alive) setDash(d); }).catch(() => {});
    load();
    const t = setInterval(load, 3000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const m = metrics || dash?.metrics;
  const history = dash?.recentHistory || [];
  const dist = dash?.vehicleDistribution || {};
  const linkStats = m?.linkStats || {};

  const avgDensity = (() => {
    const vals = Object.values(linkStats).filter((s) => s.count > 0).map((s) => s.density);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  })();

  const levelCounts = { smooth: 0, moderate: 0, heavy: 0, critical: 0 };
  for (const s of Object.values(linkStats)) if (levelCounts[s.level] != null) levelCounts[s.level]++;

  const pieData = Object.entries(dist).map(([k, v]) => ({ name: k, value: v }));
  const trendData = history.map((h) => ({ t: Math.round(h.t), congestion: Math.round(h.congestionIndex * 100), speed: h.avgSpeedKmh, vehicles: h.vehicles }));

  const recommendations = buildRecs(m, levelCounts);

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold aurora-text">Command Centre</h1>
          <p className="text-sm text-muted">Live network state · {dash?.area || 'sample network'}</p>
        </div>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard icon={Car} label="Total Vehicles" value={fmt(m?.vehicles)} sub={`${fmt(m?.movingCount)} moving`} accent="blue" />
        <StatCard icon={TrafficCone} label="Active Intersections" value={fmt(m?.intersections)} sub={`${fmt(m?.signals)} signalised`} accent="gold" />
        <StatCard icon={Waypoints} label="Avg Density" value={fmt(avgDensity, 1)} unit="v/km/ln" accent="cyan" />
        <StatCard icon={Gauge} label="Congestion Index" value={m ? Math.round(m.congestionIndex * 100) : '—'} unit="%" accent={m?.congestionIndex > 0.5 ? 'critical' : 'pink'} />
        <StatCard icon={Activity} label="Avg Speed" value={fmt(m?.avgSpeedKmh, 1)} unit="km/h" accent="jade" />
        <StatCard icon={Timer} label="Avg Wait Time" value={fmt(m?.avgWaitSec, 1)} unit="s" accent="lavender" />
        <StatCard icon={ArrowUpRight} label="Throughput" value={fmt(m?.throughputPerHour)} unit="/h" accent="lime" sub={`${fmt(m?.completedTrips)} trips done`} />
        <StatCard icon={AlertTriangle} label="Active Incidents" value={fmt(m?.activeIncidents)} accent={m?.activeIncidents ? 'critical' : 'orange'} />
        <StatCard icon={HeartPulse} label="Network Health" value={fmt(m?.networkHealth)} unit="/100" accent={m?.networkHealth < 50 ? 'critical' : 'jade'} />
      </div>

      {/* charts row */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Section title="Congestion Trend" className="lg:col-span-2">
          {trendData.length > 1 ? (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={trendData} margin={{ left: -18, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="gc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#A78BFA" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#A78BFA" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                <XAxis dataKey="t" tick={{ fill: '#A8A0AE', fontSize: 11 }} tickFormatter={(v) => `${v}s`} />
                <YAxis tick={{ fill: '#A8A0AE', fontSize: 11 }} domain={[0, 100]} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [n === 'congestion' ? `${v}%` : v, n]} />
                <Area type="monotone" dataKey="congestion" stroke="#A78BFA" fill="url(#gc)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : <Empty title="Gathering data…" hint="The trend fills in as the simulation runs." />}
        </Section>

        <Section title="Vehicle Mix">
          {pieData.length ? (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={82} paddingAngle={3}>
                  {pieData.map((e) => <Cell key={e.name} fill={VEHICLE_COLORS[e.name] || CHART_COLORS[0]} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          ) : <Empty title="No vehicles yet" />}
          <div className="mt-2 flex flex-wrap gap-2">
            {pieData.map((e) => (
              <span key={e.name} className="chip bg-black/5 text-muted">
                <span className="dot" style={{ background: VEHICLE_COLORS[e.name] || CHART_COLORS[0] }} />{e.name} {e.value}
              </span>
            ))}
          </div>
        </Section>
      </div>

      {/* bottom row */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Section title="Speed & Flow">
          {trendData.length > 1 ? (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={trendData} margin={{ left: -20, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                <XAxis dataKey="t" tick={{ fill: '#A8A0AE', fontSize: 11 }} tickFormatter={(v) => `${v}s`} />
                <YAxis tick={{ fill: '#A8A0AE', fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="speed" stroke="#49C9B0" dot={false} strokeWidth={2} name="km/h" />
                <Line type="monotone" dataKey="vehicles" stroke="#D1A45B" dot={false} strokeWidth={2} name="vehicles" />
              </LineChart>
            </ResponsiveContainer>
          ) : <Empty title="Gathering data…" />}
        </Section>

        <Section title="Road Status">
          <div className="space-y-3">
            {Object.entries(levelCounts).map(([lvl, count]) => {
              const total = Object.values(levelCounts).reduce((a, b) => a + b, 0) || 1;
              return (
                <div key={lvl}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <LevelBadge level={lvl} />
                    <span className="font-mono text-muted">{count}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-black/5">
                    <div className={`h-full bg-lvl-${lvl}`} style={{ width: `${(count / total) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 rounded-xl border border-black/10 bg-black/5 p-3 text-xs text-muted">
            Intelligent recommendations
            <ul className="mt-2 space-y-1.5">
              {recommendations.map((r) => <li key={r} className="flex gap-2 text-warm"><span className="text-lavender">›</span>{r}</li>)}
            </ul>
          </div>
        </Section>

        <Section title="Critical Alerts" right={<span className="text-xs text-muted">{incidents.length}</span>}>
          {incidents.length ? (
            <div className="space-y-2">
              {incidents.slice(0, 7).map((inc) => (
                <div key={inc.id} className="flex items-start gap-3 rounded-xl border border-black/10 bg-black/5 p-3">
                  <span className={`mt-1 dot bg-lvl-${inc.severity === 'critical' ? 'critical' : inc.severity === 'warning' ? 'heavy' : 'smooth'}`} />
                  <div className="min-w-0">
                    <div className="truncate text-sm text-warm">{inc.message}</div>
                    <div className="text-[11px] text-muted">{inc.type} · t={inc.at}s</div>
                  </div>
                </div>
              ))}
            </div>
          ) : <Empty title="All clear" hint="No active incidents in the network." />}
        </Section>
      </div>
    </div>
  );
}

function buildRecs(m, levels) {
  if (!m) return ['Waiting for live data…'];
  const r = [];
  if (m.congestionIndex > 0.45) r.push('Run adaptive signal optimisation on the busiest intersections.');
  if (levels.critical > 0) r.push(`${levels.critical} road(s) at critical congestion — inspect in the 3D twin.`);
  if (m.avgWaitSec > 25) r.push('High average wait — consider coordinated signal timing.');
  if (m.activeIncidents > 0) r.push('Active incidents present — review the Alerts panel.');
  if (!r.length) r.push('Network healthy — all corridors flowing within limits.');
  return r.slice(0, 4);
}
