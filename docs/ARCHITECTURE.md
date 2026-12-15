# Architecture
```
Engine (server/src/simulation) --tick 20Hz--> simulationService --Socket.IO 'sim:snapshot'--> React context
        ^                                         |                                              |
        | controls (REST)                         +--> persistenceService (Mongo or memory)      +--> 3D scene (refs, interpolated)
        +---- Express controllers/routes <--------+                                              +--> panels (throttled state)
```
- **Backend**: owns the single engine (`services/simulationService.js`), runs it at `SIM_TICK_HZ`, streams a snapshot each tick, exposes REST for controls, analytics, prediction and comparison.
- **Frontend**: `SimulationContext` receives snapshots. Vehicle/signal data lives in refs; the 3D scene interpolates between the last two snapshots every frame for smooth 60 fps. Panels get a throttled React-state copy (~7 Hz).
- **Comparison** runs a separate headless engine pair on the server, never touching the live engine.
- **Persistence**: Mongoose models, with an in-memory fallback chosen at startup. Only periodic metric snapshots (every 10 sim-seconds), incidents, sessions and comparison results are stored — never animation frames.
