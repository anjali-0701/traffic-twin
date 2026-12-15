import { useEffect, useState } from 'react';
import { Download, BarChart3 } from 'lucide-react';
import {
  BarChart, Bar, LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from 'recharts';
import { SimAPI } from '../services/api.js';
import { Section, LevelBadge, Empty, Spinner } from '../components/ui.jsx';
import { fmt, CHART_COLORS } from '../lib/format.js';

const tooltipStyle = { background: '#FFFFFF', border: '1px solid rgba(0,0,0,0.08)', color: '#1E2140', borderRadius: 12, fontSize: 12 };

export default function Analytics() {
  const [data, setData] = useState(null);

  useEffect(() => {
    let alive = true;
    const load = () => SimAPI.analytics().then((d) => { if (alive) setData(d); }).catch(() => {});
    load(); const t = setInterval(load, 4000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  if (!data) return <div className="grid h-64 place-items-center"><Spinner label="Loading analytics…" /></div>;

  const trend = (data.trend || []).filter((b) => b.n > 0);

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold">Traffic Analytics</h1>
          <p className="text-sm text-muted">All figures derive from recorded simulation measurements · {data.area || 'sample network'}</p>
        </div>
        <a href={SimAPI.analyticsCsvUrl()} className="btn-ghost"><Download size={15} /> Export CSV</a>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Congestion & speed over time">
          {trend.length > 1 ? (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={trend} margin={{ left: -18, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                <XAxis dataKey="tStart" tick={{ fill: '#A8A0AE', fontSize: 11 }} tickFormatter={(v) => `${v}s`} />
                <YAxis yAxisId="l" tick={{ fill: '#A8A0AE', fontSize: 11 }} />
                <YAxis yAxisId="r" orientation="right" tick={{ fill: '#A8A0AE', fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line yAxisId="l" dataKey="avgSpeedKmh" stroke="#49C9B0" dot={false} strokeWidth={2} name="Speed km/h" />
                <Line yAxisId="r" dataKey="congestionIndex" stroke="#A78BFA" dot={false} strokeWidth={2} name="Congestion" />
              </LineChart>
            </ResponsiveContainer>
          ) : <Empty title="Collecting history…" />}
        </Section>

        <Section title="Throughput & demand">
          {trend.length > 1 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={trend} margin={{ left: -18, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                <XAxis dataKey="tStart" tick={{ fill: '#A8A0AE', fontSize: 11 }} tickFormatter={(v) => `${v}s`} />
                <YAxis tick={{ fill: '#A8A0AE', fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="vehicles" fill="#7546A6" name="Vehicles" radius={[4, 4, 0, 0]} />
                <Bar dataKey="throughputPerHour" fill="#D1A45B" name="Throughput/h" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <Empty title="Collecting history…" />}
        </Section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Most congested corridors">
          {data.topCongestedLinks?.length ? (
            <div className="space-y-2">
              {data.topCongestedLinks.map((l) => (
                <div key={l.id} className="flex items-center justify-between rounded-xl border border-black/10 bg-black/5 px-3 py-2 text-sm">
                  <span className="truncate">{l.name}</span>
                  <span className="flex items-center gap-3">
                    <span className="font-mono text-xs text-muted">{l.count} veh · {Math.round(l.speedRatio * 100)}%</span>
                    <LevelBadge level={l.level} />
                  </span>
                </div>
              ))}
            </div>
          ) : <Empty title="No congested roads right now" />}
        </Section>

        <Section title="Scenario comparison">
          {data.scenarioComparison?.length ? (
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-muted">
                <tr><th className="py-2">Scenario</th><th>Speed</th><th>Congestion</th><th>Wait</th><th>Samples</th></tr>
              </thead>
              <tbody>
                {data.scenarioComparison.map((s) => (
                  <tr key={s.scenario} className="border-t border-black/10">
                    <td className="py-2 capitalize">{s.scenario}</td>
                    <td className="font-mono">{fmt(s.avgSpeedKmh, 1)}</td>
                    <td className="font-mono">{Math.round(s.congestionIndex * 100)}%</td>
                    <td className="font-mono">{fmt(s.avgWaitSec, 1)}s</td>
                    <td className="font-mono text-muted">{s.samples}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <Empty title="Run scenarios to compare" hint="Apply scenarios in the Scenario Lab to populate this table." />}
        </Section>
      </div>
    </div>
  );
}
