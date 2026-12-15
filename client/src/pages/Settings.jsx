import { useState } from 'react';
import { User, Gauge, Camera, Bell, LogOut, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSim } from '../context/SimContext.jsx';
import { useNavigate } from 'react-router-dom';
import { Section, Spinner } from '../components/ui.jsx';

export default function SettingsPage() {
  const { user, updateSettings, logout } = useAuth();
  const { control, speed } = useSim();
  const navigate = useNavigate();
  const [settings, setSettings] = useState(user?.settings || { defaultCamera: 'perspective', simSpeed: 1, heatmap: true, notifications: true });
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const upd = (k, v) => setSettings((s) => ({ ...s, [k]: v }));

  const save = async () => {
    setBusy(true); setSaved(false);
    try {
      if (user) await updateSettings(settings);
      else localStorage.setItem('tt_guest_settings', JSON.stringify(settings));
      if (settings.simSpeed) control('speed', { speed: settings.simSpeed });
      setSaved(true);
    } finally { setBusy(false); }
  };

  const onLogout = () => { logout(); localStorage.removeItem('tt_guest'); navigate('/'); };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-muted">{user ? 'Personal preferences are saved to your account.' : 'Guest mode: preferences are stored only in this browser.'}</p>
      </div>

      <Section title="Profile">
        <div className="flex items-center gap-4">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-violet-grad text-white"><User size={24} /></div>
          <div>
            <div className="font-medium">{user?.name || 'Guest user'}</div>
            <div className="text-sm text-muted">{user?.email || 'Not signed in'}</div>
            {user?.role && <span className="chip mt-1 bg-white/5 text-muted">{user.role}</span>}
          </div>
        </div>
      </Section>

      <Section title="Simulation preferences">
        <div className="space-y-5">
          <Field icon={Gauge} label="Default simulation speed">
            <div className="flex gap-2">
              {[0.5, 1, 2, 4].map((s) => (
                <button key={s} onClick={() => upd('simSpeed', s)}
                  className={`rounded-xl px-3 py-1.5 text-sm font-mono transition ${settings.simSpeed === s ? 'bg-violet-grad text-white' : 'border border-white/10 text-muted hover:text-warm'}`}>{s}x</button>
              ))}
            </div>
          </Field>
          <Field icon={Camera} label="Default camera view">
            <select className="input w-auto" value={settings.defaultCamera} onChange={(e) => upd('defaultCamera', e.target.value)}>
              <option value="perspective">Perspective</option><option value="top">Top-down</option><option value="chase">Chase</option>
            </select>
          </Field>
          <Field icon={Gauge} label="Show congestion heatmap by default">
            <Toggle on={settings.heatmap} onClick={() => upd('heatmap', !settings.heatmap)} />
          </Field>
          <Field icon={Bell} label="Notifications">
            <Toggle on={settings.notifications} onClick={() => upd('notifications', !settings.notifications)} />
          </Field>
        </div>
        <div className="mt-6 flex items-center gap-3">
          <button onClick={save} disabled={busy} className="btn-gold">{busy ? <Spinner /> : <><Save size={15} /> Save preferences</>}</button>
          {saved && <span className="text-sm text-jade">Saved ✓</span>}
        </div>
      </Section>

      <Section title="Account">
        <button onClick={onLogout} className="btn-danger"><LogOut size={15} /> {user ? 'Log out' : 'Exit guest mode'}</button>
      </Section>
    </div>
  );
}

function Field({ icon: Icon, label, children }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-2.5 text-sm"><Icon size={16} className="text-lavender" />{label}</div>
      {children}
    </div>
  );
}
function Toggle({ on, onClick }) {
  return (
    <button onClick={onClick} className={`relative h-6 w-11 rounded-full transition ${on ? 'bg-violet-grad' : 'bg-white/10'}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}
