import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Globe2, Boxes, FlaskConical, TrafficCone, Route as RouteIcon,
  TrendingUp, BarChart3, BellRing, FileText, Settings, LogOut, Activity, Pause, Play, RotateCcw,
} from 'lucide-react';
import { useSim } from '../context/SimContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { SourceBadge } from './ui.jsx';

const NAV = [
  { to: '/app', label: 'Command Centre', icon: LayoutDashboard, end: true },
  { to: '/app/geo', label: 'Geographic Twin', icon: Globe2 },
  { to: '/app/twin', label: '3D Digital Twin', icon: Boxes },
  { to: '/app/scenarios', label: 'Scenario Lab', icon: FlaskConical },
  { to: '/app/intersections', label: 'Intersections', icon: TrafficCone },
  { to: '/app/routes', label: 'Route Management', icon: RouteIcon },
  { to: '/app/prediction', label: 'Prediction', icon: TrendingUp },
  { to: '/app/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/app/alerts', label: 'Alerts', icon: BellRing },
  { to: '/app/reports', label: 'Reports', icon: FileText },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

const SPEEDS = [0.5, 1, 2, 4];

export default function Layout() {
  const { network, metrics, connected, running, speed, scenario, control } = useSim();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = () => { logout(); navigate('/'); };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-black/10 bg-plum/60 p-4 lg:flex">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-violet-grad shadow-glow">
            <Activity size={18} className="text-white" />
          </div>
          <div>
            <div className="font-display text-base font-semibold leading-none">Traffic Twin</div>
            <div className="mt-0.5 text-[10px] uppercase tracking-widest text-muted">Command Centre</div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto pr-1">
          {NAV.map((n) => (
            <NavLink
              key={n.to} to={n.to} end={n.end}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
            >
              <n.icon size={17} />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-3 border-t border-black/10 pt-3">
          <div className="flex items-center justify-between px-2">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{user?.name || 'Guest'}</div>
              <div className="truncate text-xs text-muted">{user?.email || 'not signed in'}</div>
            </div>
            <button onClick={onLogout} className="rounded-lg p-2 text-muted hover:bg-black/5 hover:text-warm" title="Log out">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="flex items-center gap-3 border-b border-black/10 bg-obsidian/70 px-4 py-3 backdrop-blur-md">
          <div className="flex items-center gap-2 text-xs">
            <span className={`dot ${connected ? 'bg-jade animate-pulse-soft' : 'bg-critical'}`} />
            <span className="text-muted">{connected ? 'Live' : 'Offline'}</span>
          </div>
          <div className="hidden items-center gap-2 text-xs text-muted sm:flex">
            <SourceBadge source={network?.meta?.source} />
            {network?.meta?.area && <span className="truncate max-w-[220px]">{network.meta.area}</span>}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden items-center gap-3 rounded-xl border border-black/10 bg-black/5 px-3 py-1.5 text-xs md:flex">
              <span className="text-muted">Vehicles</span>
              <span className="font-mono text-warm">{metrics?.vehicles ?? '—'}</span>
              <span className="text-muted">·</span>
              <span className="text-muted">Congestion</span>
              <span className="font-mono text-warm">{metrics ? Math.round(metrics.congestionIndex * 100) + '%' : '—'}</span>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-black/10 bg-black/5 p-1">
              <button
                onClick={() => control(running ? 'pause' : 'resume')}
                className="rounded-lg p-1.5 text-warm hover:bg-black/5" title={running ? 'Pause' : 'Resume'}
              >
                {running ? <Pause size={15} /> : <Play size={15} />}
              </button>
              <button onClick={() => control('reset')} className="rounded-lg p-1.5 text-muted hover:bg-black/5 hover:text-warm" title="Reset">
                <RotateCcw size={15} />
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-black/10 bg-black/5 p-1">
              {SPEEDS.map((s) => (
                <button
                  key={s} onClick={() => control('speed', { speed: s })}
                  className={`rounded-lg px-2 py-1 text-xs font-mono transition ${speed === s ? 'bg-violet-grad text-white' : 'text-muted hover:text-warm'}`}
                >{s}x</button>
              ))}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
