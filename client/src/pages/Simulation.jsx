// The main page: the 3D traffic simulation with controls and live numbers.
import { useMemo, useState, useEffect } from "react";
import { Simulation as TrafficSim } from "../traffic.js";
import City3D from "../City3D.jsx";
import { api, isLoggedIn } from "../api.js";

export default function SimulationPage() {
  // one simulation that lives as long as this page is open
  const sim = useMemo(() => new TrafficSim(), []);

  const [cars, setCars] = useState(30);          // the slider value
  const [stats, setStats] = useState({ total: 30, moving: 30, waiting: 0, phase: "h" });
  const [runName, setRunName] = useState("");
  const [message, setMessage] = useState("");

  // every 0.4s, read the latest numbers from the simulation and show them
  useEffect(() => {
    const timer = setInterval(() => setStats(sim.stats()), 400);
    return () => clearInterval(timer);
  }, [sim]);

  // when the slider moves, change how many cars are in the simulation
  function changeCars(value) {
    setCars(value);
    sim.setCarCount(value);
  }

  // save the current run to the database (needs login)
  async function saveRun() {
    setMessage("");
    try {
      await api.saveRun(runName || "My run", cars, `Phase: ${stats.phase}`);
      setMessage("Saved! See it on your Dashboard.");
      setRunName("");
    } catch (err) {
      setMessage(err.message);
    }
  }

  return (
    <div className="page">
      <h1>Traffic Simulation</h1>
      <p className="subtitle">Drag to rotate the city. Use the slider to add or remove cars.</p>

      {/* live numbers */}
      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <div className="stat"><div className="label">Total Cars</div><div className="value">{stats.total}</div></div>
        <div className="stat" style={{ borderTopColor: "#22c55e" }}><div className="label">Moving</div><div className="value">{stats.moving}</div></div>
        <div className="stat" style={{ borderTopColor: "#ef4444" }}><div className="label">Waiting at lights</div><div className="value">{stats.waiting}</div></div>
        <div className="stat" style={{ borderTopColor: "#FBBF24" }}>
          <div className="label">Green light for</div>
          <div className="value">{stats.phase === "h" ? "➡ across" : "⬆ up/down"}</div>
        </div>
      </div>

      {/* the 3D city */}
      <City3D sim={sim} height="60vh" />

      {/* controls */}
      <div className="card" style={{ marginTop: 18 }}>
        <div className="controls">
          <strong>Number of cars: {cars}</strong>
          <input type="range" min="0" max="150" value={cars}
            onChange={(e) => changeCars(Number(e.target.value))} />
          <button className="btn secondary" onClick={() => changeCars(Math.min(150, cars + 10))}>+10 cars</button>
          <button className="btn secondary" onClick={() => changeCars(Math.max(0, cars - 10))}>-10 cars</button>
        </div>
      </div>

      {/* save this run to the database */}
      <div className="card" style={{ marginTop: 18 }}>
        <h3>Save this run</h3>
        {isLoggedIn() ? (
          <div className="controls" style={{ marginTop: 12 }}>
            <input className="input" style={{ maxWidth: 260 }} placeholder="Give this run a name"
              value={runName} onChange={(e) => setRunName(e.target.value)} />
            <button className="btn pink" onClick={saveRun}>💾 Save run</button>
            {message && <span className="success">{message}</span>}
          </div>
        ) : (
          <p style={{ color: "#6b7191", marginTop: 8 }}>
            Please <a href="/login" style={{ color: "#8B5CF6", fontWeight: 600 }}>log in</a> to save your run to the database.
          </p>
        )}
      </div>
    </div>
  );
}
