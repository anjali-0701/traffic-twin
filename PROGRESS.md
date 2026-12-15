# PROGRESS — Traffic Twin

This file tracks what is built so work can resume from the exact point if a session ends.

## Legend
- [x] done & verified
- [~] in progress / partially done
- [ ] not started

## Phase 0 — Scaffolding
- [x] Inspect folder (empty), check env (Node 26, npm 11, git 2.52)
- [~] Root files (package.json, .gitignore, .env.example, README, PROGRESS)
- [x] Install dependencies (server + client)

## Phase 1 — Backend  ✅ DONE & TESTED (runs on port 5050)
- [x] Config (env, db connect with fallback)
- [x] Simulation engine (roads, vehicles IDM, signals, incidents, metrics)
- [x] Prediction service (linear-trend, vehicle clamp)
- [x] Optimization (smart signals = queue-responsive + gap-out + green-extension)
- [x] Before/after comparison service (fair: shared spawn schedule) — smart helps under High volume, ~equal at Medium (see README limitations)
- [x] Mongoose models + persistence service (in-memory fallback)
- [x] REST controllers + routes
- [x] Socket.IO gateway
- [x] app.js / server.js
- NOTE: zombie node servers from old ...\Desktop\TRAFFIC-TWIN squat port 5000; we use 5050.

## Phase 2 — Frontend  ✅ built, compiles, 3D + analytics screenshots verified headlessly
- [x] Vite + React scaffold, theme/styles (Obsidian Luxe)
- [x] Layout + sidebar navigation
- [x] Socket + simulation context/hooks
- [x] 3D City map (roads, buildings, vehicles, signals, lights)
- [x] Overview page
- [x] Live Simulation page (controls + 3D + panels)
- [x] Traffic Analytics page (Recharts)
- [x] Incident Management page
- [x] Signal Control page
- [x] Help / How It Works + Demo Guide

## Phase 3 — Docs & test
- [x] README, ARCHITECTURE, SIMULATION_LOGIC, API_DOCUMENTATION, DATABASE_SCHEMA, DEMO_GUIDE
- [~] Automated sim tests pass (7). Not yet clicked through every page manually in a real browser (Incidents, Signals, Help only compile-checked).

## Phase 4 — Git
- [ ] .gitignore verified, init repo, commit, push (WAITING for user's GitHub URL)

## Notes / decisions
- Server-authoritative sim @ ~20Hz, client interpolates for smooth 3D.
- Procedural seeded grid city (labelled "Simulated"), not real OSM.
- DB optional: in-memory fallback by default; Atlas via MONGODB_URI.
- ESM (`"type": "module"`) on both server and client.
