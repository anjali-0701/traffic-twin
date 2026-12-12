# Traffic Twin — Development Progress Log

This file tracks what is **actually implemented and verified** vs. planned, so work
can resume across sessions without redoing finished work. Keep it honest: only mark
something `done` when the code exists and (where testable) has been run.

Legend: ✅ done & verified · 🟡 implemented, not yet fully verified · ⬜ not started

_Last updated: 2026-12-12_

## Phase 0 — Environment & scaffolding
- ✅ Inspect env (Node 26, npm 11, git; **no local MongoDB** → Atlas or mongodb-memory-server)
- ✅ Root package.json, .gitignore, .env.example, PROGRESS.md
- ✅ Server package + dependency install
- ⬜ Client package (Vite) + dependency install
- ⬜ git init

## Phase 1 — Backend core (the authoritative spine)  ✅ ALL TESTS PASSING (11/11)
- ✅ utils/geo (equirectangular projection lat/lon↔meters, haversine) — tested
- ✅ core/Graph (adjacency, Dijkstra, A*, components, blocked edges) — tested
- ✅ core/RoadNetwork (OSM→connected directed links, signals, successors) — tested
- ✅ sim/idm (Intelligent Driver Model) — tested
- ✅ sim/SignalController (phase grouping by bearing, failure/preempt modes) — tested
- ✅ sim/SimulationEngine (spawn, IDM, signals, reservations, spillback, scenarios, metrics) — tested
- ✅ services/sampleNetwork (labelled fallback + test fixture)
- ✅ congestion metrics (density/occupancy/speed/queue/wait/throughput/health) — tested
- ⬜ config (db connect w/ memory-server fallback, env loader, logger)
- ⬜ services/overpassService (Overpass query + cache + graceful fallback sample net)

## Phase 2 — Backend API & realtime  ✅ (server boots, memory-server DB connects, endpoints verified live)
- ✅ config: env loader, db connect (mongodb-memory-server fallback, graceful DB-less), 
- ✅ Mongoose models: User, GeographicArea, TrafficSnapshot, TrafficAlert, PredictionRecord
- ✅ auth (register/login/jwt/bcrypt/protect+optional middleware, settings)
- ✅ services: overpass (cache+fallback), geocode (Nominatim+fallback), scenario, signalOptimisation, prediction, analytics, route
- ✅ SimulationManager (tick+broadcast loops, history ring, snapshot/alert persistence)
- ✅ REST routes: auth, geo (search/extract/areas CRUD), sim (dashboard/control/network/snapshot/scenario/intersections/optimise/route/prediction/analytics/alerts/reports)
- ✅ Socket.IO sim sync (sim:network once + sim:snapshot stream)
- NOTE: saved-area reload reduces link geometry to straight from→to (topology kept, curvature lost) — known limitation

## Phase 3 — Frontend  ✅ (production build succeeds; Three.js code-split out of main bundle)
- ✅ Vite+Tailwind+router skeleton, Obsidian Luxe theme tokens
- ✅ App layout (sidebar/topbar + sim controls), AuthContext, SimContext (socket + interpolation), api/socket services
- ✅ Landing page (animated R3F city preview, lazy-loaded)
- ✅ Command Centre dashboard (KPIs, trend/mix/flow charts, road status, recommendations, alerts)
- ✅ Geographic Twin (search → extract → NetworkMap2D, selection, save/reload areas)
- ✅ 3D Digital Twin (R3F: roads mesh, instanced interpolated vehicles, signals, heatmap, cameras, picking)
- ✅ Scenario Lab, Intersections (+optimise/fail), RouteManagement, Prediction, Analytics, Alerts, Reports, Settings
- ✅ Login/Register (+guest mode)

## Phase 4 — Tests, docs, verification  ✅
- ✅ Backend unit tests (node:test) 11/11 passing — geo, graph, IDM, signals, closure/reroute, pause/reset
- ✅ README.md (full: features, stack, architecture, install, env, Mongo, API, methodology, limitations, future)
- ✅ .env.example, seed script (verified runs), git ignore
- ✅ End-to-end live verification: server boots, memory-server DB, scenario/intersection/optimise/route/analytics/prediction/report endpoints all return real data
- ✅ Client production build (code-split: three ~818KB chunk, lazy)

## STATUS: Core platform complete and verified. Remaining = enhancements in "Future improvements" (README).

## Notes / decisions
- Projection: local equirectangular around network reference point (city-scale accurate).
- Car-following: IDM (deterministic, emergent queueing/congestion).
- Sim authority: backend fixed-step @ SIM_TICK_HZ, broadcast @ SIM_BROADCAST_HZ, client interpolates.
- Fallbacks (e.g. sample road network when Overpass is down) are always labelled `source: "sample"` and surfaced in the UI.
