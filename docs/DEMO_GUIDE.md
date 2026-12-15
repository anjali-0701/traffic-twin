# Demo Guide (for faculty presentation)
Start: `npm run dev`, open http://localhost:5173.

1. **Overview** – say: "All numbers come from one running simulation." Mention the city is simulated, not real Bengaluru data.
2. **Live Simulation** – orbit/zoom the city. Explain vehicle types, signals and that red vehicles are stopped.
3. **Controls** – Pause, Resume, Reset. Set volume to **High**. *Expect:* more vehicles, congestion rises to Heavy.
4. **Accident** – Incident Management → Road accident → pick a road (e.g. C1 → D1) → Activate. Return to Live: marker glows and a queue forms behind it. *Expect:* speed falls, queued vehicles increase.
5. **Resolve** – click Resolve; the queue should shrink once vehicles can pass again.
6. **Signal Control** – show green/yellow/red per intersection; in Manual change an intersection's timing and Apply.
7. **Smart mode** – switch to Smart; read the "Why" sentence.
8. **Comparison** – Traffic Analytics → Run comparison with **High** volume (about a second). Smart signals help most under heavy traffic. Measured with the default window (seed 7, High): waiting time −13.5 %, queue length −8.4 %, speed +5.2 %, efficiency +5.9 %, but throughput −6.1 %. At Medium volume the two are roughly equal. Say this openly: smart signals reduce waiting but are not a magic fix, and results depend on traffic volume. Re-run to confirm the numbers on your machine — they are deterministic.
9. **Prediction** – 5/10/15 min forecast; explain it is a linear trend, not AI.
10. **Viva answers** – IDM car-following; actuated signals (gap-out/extension); seeded RNG for fairness; Socket.IO streaming + client interpolation.
