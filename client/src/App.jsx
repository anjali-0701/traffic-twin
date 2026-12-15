import { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { SimProvider } from './context/SimContext.jsx';
import Layout from './components/Layout.jsx';
import { Spinner } from './components/ui.jsx';

import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import GeoTwin from './pages/GeoTwin.jsx';
// 3D twin pulls in Three.js — load it only when the route is visited
const Twin3D = lazy(() => import('./pages/Twin3D.jsx'));
import ScenarioLab from './pages/ScenarioLab.jsx';
import Intersections from './pages/Intersections.jsx';
import RouteManagement from './pages/RouteManagement.jsx';
import Prediction from './pages/Prediction.jsx';
import Analytics from './pages/Analytics.jsx';
import Alerts from './pages/Alerts.jsx';
import Reports from './pages/Reports.jsx';
import SettingsPage from './pages/Settings.jsx';

function isAllowed(user) {
  return !!user || localStorage.getItem('tt_guest') === '1';
}

function Protected({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return <div className="grid h-screen place-items-center"><Spinner label="Loading Traffic Twin…" /></div>;
  }
  if (!isAllowed(user)) return <Navigate to="/login" state={{ from: location }} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        path="/app"
        element={
          <Protected>
            <SimProvider>
              <Layout />
            </SimProvider>
          </Protected>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="geo" element={<GeoTwin />} />
        <Route path="twin" element={<Suspense fallback={<div className="grid h-[70vh] place-items-center"><Spinner label="Loading 3D engine…" /></div>}><Twin3D /></Suspense>} />
        <Route path="scenarios" element={<ScenarioLab />} />
        <Route path="intersections" element={<Intersections />} />
        <Route path="routes" element={<RouteManagement />} />
        <Route path="prediction" element={<Prediction />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="alerts" element={<Alerts />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
