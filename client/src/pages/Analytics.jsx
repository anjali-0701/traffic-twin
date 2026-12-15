/** Analytics — charts built from the live simulation history. */
import {
  ResponsiveContainer, AreaChart, Area, LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from 'recharts';
import Panel from '../components/common/Panel.jsx';
import PredictionPanel from '../components/analytics/PredictionPanel.jsx';
import ComparisonPanel from '../components/analytics/ComparisonPanel.jsx';
import { api } from '../services/api.js';
import { nodeName } from '../utils/names.js';
import { usePolling } from '../hooks/usePolling.js';

const TYPE_COLORS = { car: '#7546a6', motorcycle: '#49c9b0', bus: '#d1a45b', truck: '#6fa0c0' };
const axis = { stroke: '#a9a1b2', fontSize: 11 };
const tip = { contentStyle: { background: '#1c1823', border: '1px solid #3a3045', borderRadius: 10 }, labelStyle: { color: '#f2eef5' } };

function Chart({ title, eyebrow, children, height = 230 }) {
  return (
    <Panel title={title} eyebrow={eyebrow}>
      <div style={{ height }}>{children}</div>
    </Panel>
  );
}

export default function Analytics() {
  const data = usePolling(api.getAnalytics, 2000);
  if (!data) return <div className="page muted">Loading analytics…</div>;
  const h = data.history.map((r) => ({ ...r, time: Math.round(r.t) }));

  return (
    <div className="page">
      <div className="grid cols-2">
        <Chart eyebrow="Over time" title="Traffic density (vehicles)">
          <ResponsiveContainer><AreaChart data={h}>
            <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7546a6" stopOpacity={0.7} /><stop offset="100%" stopColor="#7546a6" stopOpacity={0} />
            </linearGradient></defs>
            <CartesianGrid stroke="#ffffff10" /><XAxis dataKey="time" {...axis} /><YAxis {...axis} /><Tooltip {...tip} />
            <Area dataKey="vehicles" name="Vehicles" stroke="#a37bd6" fill="url(#g1)" />
          </AreaChart></ResponsiveContainer>
        </Chart>
        <Chart eyebrow="Over time" title="Average speed (km/h)">
          <ResponsiveContainer><LineChart data={h}>
            <CartesianGrid stroke="#ffffff10" /><XAxis dataKey="time" {...axis} /><YAxis {...axis} /><Tooltip {...tip} />
            <Line dataKey="avgSpeed" name="Speed" stroke="#49c9b0" dot={false} strokeWidth={2} />
          </LineChart></ResponsiveContainer>
        </Chart>
        <Chart eyebrow="Over time" title="Waiting time (s) & queue length">
          <ResponsiveContainer><LineChart data={h}>
            <CartesianGrid stroke="#ffffff10" /><XAxis dataKey="time" {...axis} /><YAxis {...axis} /><Tooltip {...tip} /><Legend />
            <Line dataKey="avgWait" name="Avg wait (s)" stroke="#d1a45b" dot={false} strokeWidth={2} />
            <Line dataKey="queue" name="Avg queue" stroke="#e2574c" dot={false} strokeWidth={2} />
          </LineChart></ResponsiveContainer>
        </Chart>
        <Chart eyebrow="Right now" title="Vehicle distribution">
          <ResponsiveContainer><PieChart>
            <Pie data={data.distribution} dataKey="count" nameKey="type" innerRadius={50} outerRadius={85} paddingAngle={3}>
              {data.distribution.map((d) => <Cell key={d.type} fill={TYPE_COLORS[d.type]} stroke="none" />)}
            </Pie>
            <Tooltip {...tip} /><Legend />
          </PieChart></ResponsiveContainer>
        </Chart>
      </div>

      <div className="mt">
        <Chart eyebrow="Right now" title="Intersection performance — busiest queues">
          <ResponsiveContainer><BarChart data={data.intersections.map((i) => ({ ...i, name: nodeName(i.nodeId) }))}>
            <CartesianGrid stroke="#ffffff10" /><XAxis dataKey="name" {...axis} /><YAxis {...axis} /><Tooltip {...tip} /><Legend />
            <Bar dataKey="ns" name="North–South queue" stackId="a" fill="#7546a6" />
            <Bar dataKey="ew" name="East–West queue" stackId="a" fill="#49c9b0" radius={[6, 6, 0, 0]} />
          </BarChart></ResponsiveContainer>
        </Chart>
      </div>

      <div className="grid cols-2 mt">
        <PredictionPanel />
        <ComparisonPanel />
      </div>
    </div>
  );
}
