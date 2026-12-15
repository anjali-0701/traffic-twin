// Login and Register page. One form, with a toggle between the two.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, saveToken } from "../api.js";

export default function Login({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);  // false = login, true = sign up
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function submit(e) {
    e.preventDefault();          // stop the page from refreshing
    setError("");
    try {
      // call register or login on the server
      const result = isRegister
        ? await api.register(name, email, password)
        : await api.login(email, password);

      saveToken(result.token);   // remember the login token
      onLogin(result.name);      // tell the app who is logged in
      navigate("/dashboard");    // go to the dashboard
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page" style={{ maxWidth: 420 }}>
      <h1>{isRegister ? "Create account" : "Login"}</h1>
      <p className="subtitle">{isRegister ? "Sign up to save your runs." : "Welcome back!"}</p>

      <div className="card">
        <form onSubmit={submit}>
          {isRegister && (
            <label>Name
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
          )}
          <label>Email
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label>Password
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>

          {error && <div className="error" style={{ marginBottom: 12 }}>{error}</div>}

          <button className="btn" style={{ width: "100%" }}>
            {isRegister ? "Sign up" : "Login"}
          </button>
        </form>

        <p style={{ marginTop: 16, textAlign: "center", color: "#6b7191" }}>
          {isRegister ? "Already have an account? " : "New here? "}
          <a onClick={() => { setIsRegister(!isRegister); setError(""); }}
             style={{ color: "#8B5CF6", fontWeight: 600, cursor: "pointer" }}>
            {isRegister ? "Login" : "Create one"}
          </a>
        </p>
      </div>
    </div>
  );
}
