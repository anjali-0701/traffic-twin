# 🚦 Traffic Twin

**AI-Assisted Urban Traffic Digital Twin and Intelligent Traffic Management System**

> _See the City. Predict the Flow. Shape the Future._

Traffic Twin is an interactive digital twin of real urban road networks. It loads actual
road geometry from OpenStreetMap, runs a **genuine microscopic traffic simulation** (every
vehicle follows a car-following model and obeys real signals), and lets you observe, stress-test,
predict and optimise traffic — all from one synchronised smart-city command centre.

It is a full **MERN** application: React + Vite + Three.js on the front end, Node + Express +
Socket.IO + MongoDB on the back end.

---

## Table of contents

1. [What makes it "real"](#what-makes-it-real)
2. [Features](#features)
3. [Technology stack](#technology-stack)
4. [Architecture](#architecture)
5. [Folder structure](#folder-structure)
6. [Installation & running](#installation--running)
7. [Environment variables](#environment-variables)
8. [MongoDB setup](#mongodb-setup)
9. [API documentation](#api-documentation)
10. [How it works (methodology)](#how-it-works-methodology)
11. [Testing](#testing)
12. [Honesty & data provenance](#honesty--data-provenance)
13. [Limitations](#limitations)
14. [Future improvements](#future-improvements)

---

## What makes it "real"

This is **not** a decorative 3D animation with random dots. The simulation is a
backend-authoritative microscopic model:

- **Vehicles** move with the **Intelligent Driver Model (IDM)** — continuous acceleration based
  on gap and speed difference to the object ahead. They accelerate, brake, keep safe distances,
  queue, turn at intersections and follow valid routed paths. Congestion and stop-and-go waves
  **emerge** from these interactions; they are never scripted.
- **Signals** are real fixed-time controllers with conflict-aware phases. Red stops vehicles at
  the stop line, green releases the queue, yellow triggers a stop/go decision. Failures fall back
  to a safe all-stop; emergency vehicles trigger preemption.
- **Scenarios** (accident, closure, surge, signal failure, emergency…) mutate real simulation
  state, so their effects propagate through the same physics — queues, spillback, rerouting.
- **Everything is synchronised**: the 2D map, the 3D twin, the dashboard, routing, analytics and
  alerts all read the same live network + simulation state over Socket.IO.

The core engine (geometry, graph, IDM, signals, scenarios, routing) is covered by **automated
tests** (`npm test`) — see [Testing](#testing).

---

## Features

| Area | What it does |
|---|---|
| **Landing page** | Premium hero with an animated 3D city preview, capabilities, architecture, KPIs. |
| **Command Centre** | Live KPIs (vehicles, congestion index, speed, wait, throughput, health…), trend charts, vehicle mix, road-status breakdown, intelligent recommendations, critical alerts. |
| **Geographic Twin** | Search a place (Nominatim), load its OSM road network (Overpass), inspect roads/intersections, save & reload areas. 2D schematic map coloured by live congestion. |
| **3D Digital Twin** | Three.js / React-Three-Fiber reconstruction of the loaded network with live, interpolated vehicles, glowing signals, congestion heatmap, orbit/top/chase cameras, fullscreen, intersection picking. |
| **Scenario Lab** | 9 scenarios that change the actual simulation, with live vs. baseline deltas. |
| **Adaptive Signal Optimisation** | Webster-style green-split reallocation by observed demand, **applied live**, with before/after timings and estimated delay reduction + restore. |
| **Intersection Management** | Searchable/sortable table of intersections with queues, waits, congestion; focus syncs to map + 3D; optimise / fail / restore signals. |
| **Route Management** | Dijkstra / A* routing — shortest, fastest, and congestion-aware (avoids closures); route geometry, distance, time, congestion exposure, mode comparison. |
| **Congestion Prediction** | Transparent forecasting (moving average, Holt exponential smoothing, linear regression) with uncertainty bands and stated methodology. |
| **Analytics** | Time-bucketed trends, vehicle distribution, top congested corridors, scenario comparison, CSV export. |
| **Alerts** | Severity-filtered incident feed generated from real simulation events. |
| **Reports** | Print-ready reports (performance, congestion, intersections, scenarios, optimisation, efficiency, history) with findings & recommendations. |
| **Auth & Settings** | JWT auth (bcrypt), protected routes, guest mode, per-user simulation/display preferences. |

---

## Technology stack

**Frontend:** React 18, Vite, JavaScript (no TypeScript), Tailwind CSS, React Router, Framer Motion,
Three.js, @react-three/fiber, @react-three/drei, Recharts, Lucide, Axios, socket.io-client.

**Backend:** Node.js, Express, Socket.IO, JWT, bcryptjs, Zod validation, Helmet, CORS, morgan,
express-rate-limit.

**Database:** MongoDB + Mongoose (with `mongodb-memory-server` as a zero-install dev fallback).

**Geo & simulation:** OpenStreetMap, Overpass API, Nominatim, @turf/turf, custom equirectangular
projection, custom graph + IDM simulation engine.

---

## Architecture

```
            ┌────────────────────────── Browser (React + Vite) ──────────────────────────┐
            │  Pages ── SimContext (Socket.IO client, interpolation) ── AuthContext        │
            │  2D map (SVG)   3D twin (R3F)   charts (Recharts)   REST (Axios)             │
            └───────────────▲───────────────────────────────▲──────────────────────────────┘
                 Socket.IO   │  sim:network (once)           │  REST /api/*
                 10 Hz       │  sim:snapshot (vehicles…)     │
            ┌───────────────┴───────────────────────────────┴──────────────────────────────┐
            │  Express API  ──  SimulationManager (tick + broadcast loops, history)          │
            │                      │                                                          │
            │   geographicService ─┤  SimulationEngine (authoritative)                        │
            │   (Overpass/Nominatim)│   IDM vehicles · SignalControllers · scenarios · metrics│
            │   RoadNetwork ◄──────┘   RoadNetwork (OSM → projected directed graph)           │
            │   services: scenario, signalOptimisation, prediction, analytics, route         │
            │   MongoDB (User, GeographicArea, TrafficSnapshot, TrafficAlert, Prediction)     │
            └───────────────────────────────────────────────────────────────────────────────┘
```

The **backend is authoritative** for simulation state. It advances a fixed-step engine, broadcasts
compact snapshots at ~10 Hz, and the client **interpolates** vehicle positions between snapshots in
its own render loop (so the network carries far less than every rendered frame).

---

## Folder structure

```
TRAFFIC-TWIN/
├── package.json            # root scripts (dev / build / test / seed) via concurrently
├── .env.example            # copy to server/.env
├── PROGRESS.md             # honest build log
├── server/
│   ├── server.js           # http + Socket.IO + DB + sim bootstrap
│   ├── scripts/seed.js     # demo user + sample area
│   ├── test/               # node:test suites (geo, graph, idm, signals, sim)
│   └── src/
│       ├── app.js          # Express app, routes, middleware
│       ├── config/         # env, db (memory-server fallback)
│       ├── core/           # Graph (Dijkstra/A*), RoadNetwork (OSM→graph pipeline)
│       ├── sim/            # idm, SignalController, SimulationEngine, SimulationManager, vehicleTypes
│       ├── services/       # overpass, geocode, scenario, signalOptimisation, prediction, analytics, route, sampleNetwork
│       ├── models/         # Mongoose models
│       ├── middleware/     # auth, validation, errors
│       ├── routes/         # auth, geo, sim
│       ├── sockets/        # Socket.IO wiring
│       └── utils/          # geo (projection/haversine), random (seeded PRNG)
└── client/
    ├── vite.config.js      # proxies /api and /socket.io to :5000
    ├── tailwind.config.js  # Obsidian Luxe design tokens
    └── src/
        ├── App.jsx, main.jsx
        ├── context/        # AuthContext, SimContext
        ├── services/       # api (axios), socket
        ├── components/      # Layout, ui, NetworkMap2D, LandingCity, three/TwinScene
        ├── pages/          # Landing, Login, Register, Dashboard, GeoTwin, Twin3D, ScenarioLab,
        │                   #  Intersections, RouteManagement, Prediction, Analytics, Alerts, Reports, Settings
        └── lib/            # formatting + palette helpers
```

---

## Installation & running

**Prerequisites:** Node.js ≥ 20 (tested on 26), npm. MongoDB optional (see below).

```bash
# 1. install everything (root tooling + server + client)
npm install
npm run install:all

# 2. configure the backend env
cp .env.example server/.env        # Windows: copy .env.example server\.env
#   then edit server/.env — the defaults use the in-process memory DB (USE_MEMORY_DB=true)

# 3. run both servers together (backend :5000, client :5173)
npm run dev
```

Then open **http://localhost:5173**. Click **Enter Command Centre** → _Continue as guest_ to explore
immediately, or register an account (needs a database).

Run them separately if you prefer:

```bash
npm run dev:server     # backend only
npm run dev:client     # frontend only
npm run build          # production client build (client/dist)
npm test               # backend test suite
npm run seed           # create a demo user + sample area (needs a persistent DB)
```

Demo login after seeding against a persistent DB: `operator@traffictwin.dev` / `traffictwin123`.

---

## Environment variables

All backend config lives in `server/.env` (see `.env.example`). Key ones:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `5000` | API + Socket.IO port |
| `CLIENT_ORIGIN` | `http://localhost:5173` | CORS / socket origin (comma-sep for several) |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/traffic_twin` | MongoDB connection string |
| `USE_MEMORY_DB` | `true` | Dev only: run an in-process real `mongod` via memory-server |
| `JWT_SECRET` | _(change me)_ | JWT signing secret |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `OVERPASS_API_URL` | overpass-api.de | Overpass endpoint |
| `NOMINATIM_URL` | nominatim.openstreetmap.org | Geocoding endpoint |
| `OSM_USER_AGENT` | TrafficTwin/0.1 | Sent per OSM usage policy (use a generic value) |
| `OVERPASS_CACHE_TTL_MS` | `86400000` | On-disk Overpass cache lifetime (1 day) |
| `SIM_TICK_HZ` / `SIM_BROADCAST_HZ` | `20` / `10` | Simulation step & broadcast rates |

**Never commit `server/.env`** — it is git-ignored. `.env.example` is the safe template.

---

## MongoDB setup

The server needs MongoDB **only** for auth, saved areas, and persisted snapshots/alerts — the live
simulation runs without it. Three options:

1. **Zero-install dev (default):** `USE_MEMORY_DB=true`. On first run this downloads a real `mongod`
   binary and runs it in-process. Data is **not** persisted across restarts.
2. **Local MongoDB:** install MongoDB Community, set `USE_MEMORY_DB=false` and
   `MONGODB_URI=mongodb://127.0.0.1:27017/traffic_twin`.
3. **MongoDB Atlas (recommended for real persistence):** create a free cluster, set
   `MONGODB_URI=mongodb+srv://…` and `USE_MEMORY_DB=false`.

If no database is reachable in development the server logs a clear warning and continues DB-less
(auth and saved areas are disabled; everything else works).

---

## API documentation

Base URL `http://localhost:5000/api`. JSON in/out. Auth via `Authorization: Bearer <token>`.

### Auth
| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/register` | `{name,email,password}` | returns `{token,user}` |
| POST | `/auth/login` | `{email,password}` | returns `{token,user}` |
| GET | `/auth/me` | — | current user (protected) |
| PATCH | `/auth/settings` | settings subset | update preferences (protected) |

### Geo
| Method | Path | Body / Query | Notes |
|---|---|---|---|
| GET | `/geo/search?q=` | — | Nominatim search (+ fallback) |
| POST | `/geo/extract` | `{bbox,areaName?,forceSample?,densityFactor?}` | fetch OSM, build network, load into live sim |
| GET/POST/DELETE | `/geo/areas…` | — | saved-area CRUD + `/areas/:id/load` (protected) |

### Simulation
| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/sim/network` | — | static network geometry |
| GET | `/sim/snapshot` | — | current snapshot (vehicles, signals, metrics) |
| GET | `/sim/dashboard` | — | metrics + recent history + incidents + vehicle mix |
| POST | `/sim/control` | `{action,speed?,factor?}` | `start/pause/resume/reset/speed/density` |
| GET/POST | `/sim/scenarios`, `/sim/scenario` | `{name,linkId?,nodeId?}` | list / apply a scenario |
| GET | `/sim/intersections` | — | per-intersection stats |
| POST | `/sim/intersections/optimise` · `/restore` · `/signal-failure` | `{nodeId,…}` | signal control |
| POST | `/sim/route` | `{from,to,mode?,compare?}` | routing + comparison |
| POST | `/sim/prediction` | `{method?,metric?,horizonSec?}` | forecast |
| GET | `/sim/analytics` · `/sim/analytics/export.csv` | — | analytics + CSV |
| GET | `/sim/alerts` · `/sim/reports/:kind` | — | alerts / report |

### Socket.IO events (server → client)
- `sim:network` — static network (sent on connect and on area load)
- `sim:snapshot` — `{ time, vehicles:[[id,x,y,heading,type,speed,lane]], signals, incidents, metrics, scenario, speed }` at ~10 Hz

---

## How it works (methodology)

**Digital twin.** A live virtual model of a physical road network kept in sync with a simulation,
usable for observation, what-if analysis and optimisation.

**Coordinate projection.** Lat/lon are **never** treated as Cartesian. An equirectangular projection
anchored at the network centre converts lat/lon → local metres (`server/src/utils/geo.js`); distortion
is sub-1% at city scale.

**Graph modelling.** Ways are split at junction nodes into **directed links** (one per drivable
direction, respecting one-ways), the largest weakly-connected component is kept, and a routing graph
(nodes = intersections, edges = links, weight = travel time) is built. Routing uses **Dijkstra** and
**A\*** with a straight-line time heuristic (`server/src/core/`).

**Car-following (traffic-flow theory).** The **Intelligent Driver Model** governs acceleration from
desired speed, gap and approach rate. Red lights / unavailable next links / downstream spillback act
as virtual obstacles, so **queueing** and **congestion propagation** are emergent.

**Signals (adaptive control).** Fixed-time controllers group approaches into conflict-reduced phases
by bearing. Optimisation reallocates green time in proportion to observed demand (a **Webster-style**
split) and applies it live.

**Congestion.** Per-link density, occupancy, mean speed, queue length and wait are computed each tick;
the network **congestion index** is a vehicle-weighted speed deficit (0 = free-flow, 1 = gridlock).

**Forecasting.** Moving average, **Holt** exponential smoothing, and **linear regression** over the
recorded metric history, with uncertainty bands. Methods are stated; nothing claims a trained model.

**Evaluation.** Predictions can be stored (`PredictionRecord`) and later scored (MAE/RMSE) against
observations.

---

## Testing

Backend engine tests run with the built-in Node test runner — **no external test deps**:

```bash
npm test           # or: cd server && node --test test/
```

Covered (all passing): projection round-trip & non-Cartesian distances; Dijkstra/A\* + blocked-edge
avoidance; OSM → connected directed graph; IDM acceleration/braking; vehicles move on valid links;
**red signals stop vehicles & queues form**; **heavier demand → higher congestion & lower speed**;
road closure blocks routing + reroutes; pause/resume/reset; signal-failure safe fallback.

> The test suite genuinely executes the engine for tens of simulated seconds — results above are from
> real runs, not assertions-on-mocks.

---

## Honesty & data provenance

Traffic Twin is deliberate about **not** misrepresenting data:

- **OpenStreetMap provides road _geometry_, not live traffic.** Simulated vehicles are always labelled
  as simulation — never presented as real-world live traffic.
- When Overpass/Nominatim are unavailable or an area has no roads, a **clearly labelled sample network**
  (`source: "sample"`, shown as a "Sample data" badge) is used instead of pretending.
- Forecasts state their method; optimisation delay figures are labelled as a proxy index vs. measured.
- Map data © OpenStreetMap contributors (ODbL); a descriptive User-Agent is sent and Overpass results
  are cached on disk to respect usage policy.

---

## Limitations

- **Signal phasing** is a 2-phase opposite-pairing by bearing; it prevents the main crossing conflict
  but does not model protected turns or multi-ring plans.
- **Unsignalised intersections** use a single-crossing reservation (give-way), not full gap-acceptance.
- **Lane changing** is simplified (merge-around-accident + least-occupied-lane on entry).
- **No building footprints** — only the highway network is fetched; the 3D scene renders roads, signals
  and vehicles (buildings are a future addition).
- **Saved-area reload** preserves topology but straightens link curvature (geometry is re-derived).
- **`mongodb-memory-server`** data does not persist across restarts; use local/Atlas MongoDB for real
  persistence.
- Large OSM areas are guard-railed (~25 km²); zoom in for full detail.

---

## Future improvements

- Fetch OSM building footprints for a fuller 3D city.
- Historical replay & scenario A/B diffing from persisted snapshots.
- Coordinated "green-wave" signal plans and gap-acceptance at unsignalised nodes.
- Slippy-tile basemap under the 2D map.
- Multi-tenant simulations (per-user live twins) and worker-thread sim for very large networks.
- Online forecast evaluation dashboard (MAE/RMSE over time).

---

_Map data © OpenStreetMap contributors (ODbL). Built with the MERN stack, Three.js and a custom IDM
traffic-simulation engine._
