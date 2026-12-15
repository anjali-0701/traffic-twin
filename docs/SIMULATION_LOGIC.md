# Simulation Logic
**Network.** A seeded 6×5 grid. Each road is two directed edges (one per direction). Units: metres and seconds.

**Vehicle movement.** Each vehicle has position `s` on its edge and speed `v`. Acceleration uses a simplified *Intelligent Driver Model*: `a = amax·(1 − (v/v0)^4 − (s*/gap)²)`, where `s*` grows with speed and closing speed. The "gap" is the nearest of: the vehicle ahead, an incident obstacle, a red/yellow stop line, or the first car on the next road when approaching an intersection. At an intersection the vehicle picks an outgoing road (prefers straight, no U-turn, avoids closed roads); at the boundary half of trips end.

**Density / speed / waiting.** Vehicle count = vehicles on roads. Average speed = mean `v`. A vehicle with `v < 0.4 m/s` accrues waiting time. Congestion index = `(1 − avgSpeed/avgFreeFlowSpeed)·100`.

**Queues.** A vehicle counts as queued if `v < 0.6 m/s` and it is within 45 m of the stop line of an approach. Queue per axis (NS/EW) is summed per intersection.

**Signals.** Each intersection alternates NS and EW: green → yellow (3 s) → all-red (1 s) → other axis. *Manual*: fixed user-set green (6–26 s). *Smart*: on green start, green = `6 + 2.2 × queue` clamped 6–26 s; **gap-out** ends green early (after 6 s) when its queue is empty but cross traffic waits; **extension** holds green rather than switching to an empty approach (max 26 s). Each decision stores a text reason shown in the UI.

**Incidents.** Accident/breakdown = stationary obstacle at 55 % of the road (vehicles brake behind it). Closure = road excluded from routing and entry. Surge = spawn rate and vehicle cap multiplied (×1.4, ×1.8 for high severity) for 90 s.

**Throughput.** Trips finished in the last 60 sim-seconds.

**Determinism.** Seeded RNG + fixed steps ⇒ identical runs.

**Prediction.** Least-squares line through the last ≤60 congestion samples, projected to 300/600/900 s with **damping** (the slope is applied for at most 120 s, then held, because a straight line rarely lasts 15 minutes), clamped 0–100. Vehicle forecast is capped at 1.3× the recent maximum. No confidence score is shown because none is statistically justified.

**Comparison.** One spawn schedule (time, entry road, vehicle type) is built from a seed and fed to two engines — fixed vs smart. After a warm-up, metrics are averaged over the measurement window; % change = (after − before)/|before|.
