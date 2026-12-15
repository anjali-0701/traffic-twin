import { Routes, Route } from 'react-router-dom';
import AppLayout from './layouts/AppLayout.jsx';
import Overview from './pages/Overview.jsx';
import LiveSimulation from './pages/LiveSimulation.jsx';
import Analytics from './pages/Analytics.jsx';
import Incidents from './pages/Incidents.jsx';
import Signals from './pages/Signals.jsx';
import Help from './pages/Help.jsx';
import Toasts from './components/common/Toasts.jsx';

export default function App() {
  return (
    <>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Overview />} />
          <Route path="/live" element={<LiveSimulation />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/incidents" element={<Incidents />} />
          <Route path="/signals" element={<Signals />} />
          <Route path="/help" element={<Help />} />
        </Route>
      </Routes>
      <Toasts />
    </>
  );
}
