// The first page people see. A title, a live 3D city, and some info cards.
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Simulation as TrafficSim } from "../traffic.js";
import City3D from "../City3D.jsx";

export default function Home() {
  // make one simulation just for the preview on this page
  const sim = useMemo(() => new TrafficSim(), []);

  return (
    <div className="page">
      <div className="hero">
        <span className="tag">Mini Smart-City Project</span>
        <h1>Welcome to <span className="gradient">Traffic Twin</span></h1>
        <p>
          A 3D model of a city where cars drive on roads and stop at traffic lights.
          Watch the traffic, add more cars, and see the city get busy.
        </p>
        <div className="center">
          <Link to="/simulation" className="btn">▶ Start Simulation</Link>
          <Link to="/login" className="btn secondary">Login / Sign up</Link>
        </div>
      </div>

      {/* a live 3D preview of the city */}
      <City3D sim={sim} height="55vh" />

      {/* short info cards */}
      <div className="grid grid-3" style={{ marginTop: 22 }}>
        <div className="card">
          <h3>🚗 Live Traffic</h3>
          <p style={{ color: "#6b7191", marginTop: 8 }}>
            Cars move along the roads and stop when the light turns red, just like real traffic.
          </p>
        </div>
        <div className="card">
          <h3>🎮 You Control It</h3>
          <p style={{ color: "#6b7191", marginTop: 8 }}>
            Use the slider to add more cars and watch traffic jams build up at the signals.
          </p>
        </div>
        <div className="card">
          <h3>💾 Save Your Runs</h3>
          <p style={{ color: "#6b7191", marginTop: 8 }}>
            Log in to save a simulation run to the database and see it on your dashboard.
          </p>
        </div>
      </div>
    </div>
  );
}
