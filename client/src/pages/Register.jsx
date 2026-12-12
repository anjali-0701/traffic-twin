import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Spinner } from '../components/ui.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const upd = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      await register(form.name, form.email, form.password);
      navigate('/app', { replace: true });
    } catch (e2) {
      setErr(e2.message + (e2.details ? ` (${e2.details.map((d) => d.message).join(', ')})` : ''));
    } finally { setBusy(false); }
  };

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
          <h1 className="font-display text-2xl font-semibold">Create your account</h1>
          <p className="mt-1 text-sm text-muted">Save areas, settings and reports.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div><label className="label">Name</label><input className="input" value={form.name} onChange={upd('name')} required /></div>
            <div><label className="label">Email</label><input className="input" type="email" value={form.email} onChange={upd('email')} required /></div>
            <div><label className="label">Password</label><input className="input" type="password" value={form.password} onChange={upd('password')} required minLength={8} /><p className="mt-1 text-[11px] text-muted">At least 8 characters.</p></div>
            {err && <div className="rounded-lg border border-critical/30 bg-critical/10 px-3 py-2 text-xs text-critical">{err}</div>}
            <button className="btn-primary w-full" disabled={busy}>{busy ? <Spinner /> : <>Create account <ArrowRight size={16} /></>}</button>
          </form>
          <div className="mt-4 text-sm"><span className="text-muted">Already registered? </span><Link to="/login" className="text-lavender hover:underline">Sign in</Link></div>
        </div>
      </div>
    </div>
  );
}
