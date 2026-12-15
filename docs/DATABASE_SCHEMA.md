# Database Schema (MongoDB / Mongoose)
- **SimulationSession**: label, seed, volume, signalMode, durationSec, summary{avgSpeedKmh, congestionIndex, avgWaitSec, avgQueue, efficiency, throughputPerMin}, timestamps.
- **Snapshot**: session (ref SimulationSession, optional), simTime, vehicles, avgSpeedKmh, congestionIndex, avgWaitSec, avgQueue, efficiency, throughputPerMin. Sampled every 10 sim-seconds.
- **IncidentLog**: incidentId, type, label, severity, edgeId, simTimeCreated, resolvedAt.
- **OptimizationResult**: config{seed, volume, warmupSec, measureSec}, before, after, metrics[].

The road network and signal state are generated deterministically from the seed by the engine, so they are not stored as separate collections (stored sessions keep the seed to reproduce them). Without `MONGODB_URI`, the same API is served from a capped in-memory store.
