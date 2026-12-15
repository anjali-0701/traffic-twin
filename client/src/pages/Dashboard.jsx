// The dashboard: shows overall numbers and the runs this user saved.
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { api, isLoggedIn } from "../api.js";

export default function Dashboard({ user }) {
  const [stats, setStats] = useState({ users: 0, runs: 0 });
  const [runs, setRuns] = useState([]);

  // load the data from the server when the page opens
  useEffect(() => {
    api.getStats().then(setStats).catch(() => {});
    if (isLoggedIn()) api.getRuns().then(setRuns).catch(() => {});
  }, []);

  // delete one saved run
  async function remove(id) {
    await api.deleteRun(id);
    setRuns(runs.filter((r) => r._id !== id));   // remove it from the screen too
  }

  // if not logged in, ask them to log in
  if (!isLoggedIn()) {
    return (
      <div className="page">
        <h1>Dashboard</h1>
        <div className="card">
          <p>Please <Link to="/login" style={{ color: "#8B5CF6", fontWeight: 600 }}>log in</Link> to see your saved runs.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <h1>Dashboard</h1>
      <p className="subtitle">Hello {user}! Here are the numbers and your saved runs.</p>

      {/* overall numbers */}
      <div className="grid grid-3" style={{ marginBottom: 22 }}>
        <div className="stat"><div className="label">Registered users</div><div className="value">{stats.users}</div></div>
        <div className="stat" style={{ borderTopColor: "#F472B6" }}><div className="label">Total saved runs</div><div className="value">{stats.runs}</div></div>
        <div className="stat" style={{ borderTopColor: "#2DD4BF" }}><div className="label">My saved runs</div><div className="value">{runs.length}</div></div>
      </div>

      {/* my saved runs */}
      <div className="card">
        <h3 style={{ marginBottom: 12 }}>My Saved Runs</h3>
        {runs.length === 0 ? (
          <p style={{ color: "#6b7191" }}>
            No saved runs yet. Go to the <Link to="/simulation" style={{ color: "#8B5CF6", fontWeight: 600 }}>Simulation</Link> page and save one!
          </p>
        ) : (
          <table>
            <thead>
              <tr><th>Name</th><th>Cars</th><th>Note</th><th>Date</th><th></th></tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r._id}>
                  <td>{r.name}</td>
                  <td>{r.cars}</td>
                  <td>{r.note}</td>
                  <td>{new Date(r.createdAt).toLocaleDateString()}</td>
                  <td><button className="btn danger" onClick={() => remove(r._id)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
