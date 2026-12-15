import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Activity, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Spinner } from '../components/ui.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const dest = location.state?.from?.pathname || '/app';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      await login(email, password);
      navigate(dest, { replace: true });
    } catch (e2) {
      setErr(e2.message);
    } finally { setBusy(false); }
  };

  const guest = () => { localStorage.setItem('tt_guest', '1'); navigate('/app', { replace: true }); };

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2.5">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-violet-grad shadow-glow">
            <Activity size={20} className="text-white" />
          </div>
          <span className="font-display text-xl font-semibold">Traffic Twin</span>
        </Link>
        <div className="card card-pad">
          <h1 className="font-display text-2xl font-semibold">Welcome back</h1>
          <p className="mt-1 text-sm text-muted">Sign in to the command centre.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label className="label">Email</label>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
            </div>
            <div>
              <label className="label">Password</label>
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {err && <div className="rounded-lg border border-critical/30 bg-critical/10 px-3 py-2 text-xs text-critical">{err}</div>}
            <button className="btn-primary w-full" disabled={busy}>
              {busy ? <Spinner /> : <>Sign in <ArrowRight size={16} /></>}
            </button>
          </form>
          <div className="mt-4 flex items-center justify-between text-sm">
            <Link to="/register" className="text-lavender hover:underline">Create account</Link>
            <button onClick={guest} className="text-muted hover:text-warm">Continue as guest →</button>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            Guest mode explores the live simulation without an account. Saving areas and personal
            settings require registration (and a connected database).
          </p>
        </div>
      </div>
    </div>
  );
}
