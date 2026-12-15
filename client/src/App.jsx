// The main app: the top navbar and the different pages.
import { useState, useEffect } from "react";
import { Routes, Route, NavLink, useNavigate } from "react-router-dom";
import { api, isLoggedIn, logout } from "./api.js";

import Home from "./pages/Home.jsx";
import Simulation from "./pages/Simulation.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Login from "./pages/Login.jsx";

export default function App() {
  const [user, setUser] = useState(null);   // the logged-in user's name, or null
  const navigate = useNavigate();

  // When the app opens, if we have a saved token, ask the server who we are.
  useEffect(() => {
    if (isLoggedIn()) {
      api.me().then((u) => setUser(u.name)).catch(() => logout());
    }
  }, []);

  function handleLogout() {
    logout();
    setUser(null);
    navigate("/");
  }

  return (
    <>
      <nav className="navbar">
        <span className="brand">🚦 Traffic Twin</span>
        <div className="links">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/simulation">Simulation</NavLink>
          <NavLink to="/dashboard">Dashboard</NavLink>
          {user
            ? <a onClick={handleLogout} style={{ cursor: "pointer" }}>Logout ({user})</a>
            : <NavLink to="/login">Login</NavLink>}
        </div>
      </nav>

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/simulation" element={<Simulation />} />
        <Route path="/dashboard" element={<Dashboard user={user} />} />
        <Route path="/login" element={<Login onLogin={setUser} />} />
      </Routes>
    </>
  );
}
