import { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity, Globe2, Boxes, Gauge, FlaskConical, TrendingUp, Route as RouteIcon,
  TrafficCone, ArrowRight, ShieldCheck, Cpu, Radio,
} from 'lucide-react';
const LandingCity = lazy(() => import('../components/LandingCity.jsx'));

const CAPABILITIES = [
  { icon: Globe2, title: 'Real Geographic Networks', body: 'Search any city and load its actual road network from OpenStreetMap — geometry, classes, one-ways and intersections.' },
  { icon: Boxes, title: 'Immersive 3D Digital Twin', body: 'Watch real vehicles flow through a 3D reconstruction of the selected streets, lane by lane, signal by signal.' },
  { icon: Cpu, title: 'True Microscopic Simulation', body: 'Every vehicle follows an Intelligent Driver Model. Congestion, queues and jams emerge from physics — never scripted.' },
  { icon: FlaskConical, title: 'Scenario Laboratory', body: 'Inject accidents, closures, surges, signal failures and emergency vehicles — and watch the network truly respond.' },
  { icon: TrafficCone, title: 'Adaptive Signal Control', body: 'Rebalance green time by live demand and apply it to the running simulation, then measure the before/after impact.' },
  { icon: TrendingUp, title: 'Transparent Forecasting', body: 'Moving-average, exponential-smoothing and regression forecasts of congestion — with stated methods, not black boxes.' },
];

const STEPS = [
  { n: '01', title: 'Select an area', body: 'Search a locality; we query OpenStreetMap for the drivable road network within your bounding box.' },
  { n: '02', title: 'Build the graph', body: 'Roads are projected to metres, split at junctions into directed links, validated for connectivity, and turned into a routing graph.' },
  { n: '03', title: 'Simulate', body: 'A backend-authoritative engine spawns vehicles, drives them with IDM, runs the signals, and streams state over Socket.IO.' },
  { n: '04', title: 'Analyse & optimise', body: 'Dashboards, prediction, routing and signal optimisation all read the same live state — fully synchronised.' },
];

const KPIS = [
  { v: 'IDM', l: 'Car-following model' },
  { v: 'A*', l: 'Live congestion routing' },
  { v: '10 Hz', l: 'Real-time state stream' },
  { v: '9', l: 'Scenario types' },
];

export default function Landing() {
  return (
    <div className="min-h-screen">
      {/* Nav */}
      <header className="sticky top-0 z-20 border-b border-white/5 bg-obsidian/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-violet-grad shadow-glow">
              <Activity size={18} className="text-white" />
            </div>
            <span className="font-display text-lg font-semibold">Traffic Twin</span>
          </div>
          <nav className="flex items-center gap-2">
            <Link to="/login" className="btn-ghost">Sign in</Link>
            <Link to="/app" className="btn-primary">Launch <ArrowRight size={16} /></Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-0 h-[560px] opacity-80">
          <Suspense fallback={null}><LandingCity /></Suspense>
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-obsidian/30 via-obsidian/40 to-obsidian" />
        <div className="relative mx-auto max-w-7xl px-5 pb-20 pt-24 text-center">
          <motion.span
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="chip mx-auto mb-6 w-fit border border-white/10 bg-white/5 text-lavender"
          >
            <Radio size={13} /> Urban Mobility Intelligence Platform
          </motion.span>
          <motion.h1
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
            className="font-display text-4xl font-bold leading-tight sm:text-6xl"
          >
            See the City. <span className="bg-violet-grad bg-clip-text text-transparent">Predict the Flow.</span><br />
            Shape the Future.
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }}
            className="mx-auto mt-5 max-w-2xl text-base text-muted sm:text-lg"
          >
            An interactive digital twin of real urban road networks. Load actual streets, run a genuine
            traffic simulation, and explore how congestion forms, spreads and can be tamed.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3"
          >
            <Link to="/app" className="btn-gold">Enter Command Centre <ArrowRight size={16} /></Link>
            <Link to="/register" className="btn-ghost">Create free account</Link>
          </motion.div>

          <div className="mx-auto mt-14 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
            {KPIS.map((k) => (
              <div key={k.l} className="glass rounded-2xl px-4 py-4">
                <div className="font-display text-2xl font-semibold text-gold">{k.v}</div>
                <div className="mt-1 text-xs text-muted">{k.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="mx-auto max-w-7xl px-5 py-20">
        <div className="mb-12 text-center">
          <h2 className="font-display text-3xl font-semibold">A real command centre, not a mock-up</h2>
          <p className="mx-auto mt-3 max-w-2xl text-muted">Every panel is wired to one shared, authoritative simulation state.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((c, i) => (
            <motion.div
              key={c.title}
              initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
              className="card card-pad"
            >
              <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-violet/15 text-lavender">
                <c.icon size={20} />
              </div>
              <h3 className="section-title">{c.title}</h3>
              <p className="mt-2 text-sm text-muted">{c.body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-white/5 bg-plum/30 py-20">
        <div className="mx-auto max-w-7xl px-5">
          <div className="mb-12 text-center">
            <h2 className="font-display text-3xl font-semibold">How the digital twin works</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.n} className="card card-pad">
                <div className="font-mono text-sm text-gold">{s.n}</div>
                <h3 className="mt-2 font-display text-base font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Honesty / tech */}
      <section className="mx-auto max-w-7xl px-5 py-20">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <h2 className="font-display text-3xl font-semibold">Honest by design</h2>
            <p className="mt-4 text-muted">
              Traffic Twin never dresses up fake data as real. OpenStreetMap provides geographic road
              geometry — not live traffic — so simulated flow is always labelled as simulation. When a
              map service is unavailable, a clearly marked sample network stands in rather than pretending.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                'Real OSM geometry vs. simulated traffic are always distinguished',
                'Forecasts state their method (no unexplained "AI")',
                'Backend-authoritative state; clients interpolate smoothly',
                'Graph, geometry, signals and simulation covered by automated tests',
              ].map((t) => (
                <li key={t} className="flex items-start gap-2.5">
                  <ShieldCheck size={17} className="mt-0.5 shrink-0 text-jade" /><span className="text-muted">{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="card card-pad">
            <div className="mb-4 flex items-center gap-2 text-sm text-muted"><Gauge size={16} className="text-lavender" /> Technology architecture</div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              {[
                ['Frontend', 'React · Vite · Tailwind'],
                ['3D', 'Three.js · React Three Fiber'],
                ['Realtime', 'Socket.IO'],
                ['Backend', 'Node · Express'],
                ['Database', 'MongoDB · Mongoose'],
                ['Geo', 'OpenStreetMap · Overpass · Turf'],
                ['Routing', 'Dijkstra · A*'],
                ['Model', 'IDM car-following'],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-white/5 bg-black/20 px-3 py-2.5">
                  <div className="text-xs uppercase tracking-wide text-muted">{k}</div>
                  <div className="mt-0.5 font-medium text-warm">{v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-5xl px-5 pb-24">
        <div className="card relative overflow-hidden p-10 text-center">
          <div className="absolute inset-0 -z-0 bg-violet-grad opacity-10" />
          <h2 className="relative font-display text-3xl font-semibold">Step into the command centre</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-muted">Load a city, press play, and watch the traffic live.</p>
          <div className="relative mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/app" className="btn-gold">Launch Traffic Twin <ArrowRight size={16} /></Link>
            <Link to="/login" className="btn-ghost">Sign in</Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/5 py-8 text-center text-xs text-muted">
        Traffic Twin · AI-Assisted Urban Traffic Digital Twin · Map data © OpenStreetMap contributors (ODbL)
      </footer>
    </div>
  );
}
