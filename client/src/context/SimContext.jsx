import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { getSocket } from '../services/socket.js';
import { SimAPI } from '../services/api.js';

const SimContext = createContext(null);
export const useSim = () => useContext(SimContext);

/**
 * Holds the live simulation state from Socket.IO.
 *
 * High-frequency vehicle data (10 Hz) is kept in refs so the 3D scene can
 * interpolate in its own render loop WITHOUT forcing React re-renders. Metrics,
 * signals and incidents are mirrored into React state at a throttled ~2 Hz for
 * dashboards and panels.
 */
export function SimProvider({ children }) {
  const [network, setNetwork] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [signals, setSignals] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [scenario, setScenario] = useState('normal');
  const [speed, setSpeed] = useState(1);
  const [running, setRunning] = useState(true);
  const [connected, setConnected] = useState(false);

  // refs for interpolation (not triggering re-render)
  const latestRef = useRef({ vehicles: new Map(), t: 0 });
  const prevRef = useRef({ vehicles: new Map(), t: 0 });
  const signalStateRef = useRef(new Map()); // nodeId -> states map
  const lastMetricPush = useRef(0);
  const [selected, setSelected] = useState({ linkId: null, nodeId: null });

  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    const onNetwork = (net) => {
      setNetwork(net);
      // reset interpolation buffers on a new network
      prevRef.current = { vehicles: new Map(), t: performance.now() };
      latestRef.current = { vehicles: new Map(), t: performance.now() };
    };

    const onSnapshot = (snap) => {
      const now = performance.now();
      const map = new Map();
      for (const v of snap.vehicles) {
        // [id, x, y, heading, type, speed, lane]
        map.set(v[0], { x: v[1], y: v[2], h: v[3], type: v[4], speed: v[5], lane: v[6] });
      }
      prevRef.current = latestRef.current;
      latestRef.current = { vehicles: map, t: now };

      const sigMap = new Map();
      for (const s of snap.signals || []) sigMap.set(s.nodeId, s.states);
      signalStateRef.current = sigMap;

      // throttle React-visible state to ~2 Hz
      if (now - lastMetricPush.current > 480) {
        lastMetricPush.current = now;
        if (snap.metrics) setMetrics(snap.metrics);
        setSignals(snap.signals || []);
        setIncidents(snap.incidents || []);
        if (snap.scenario) setScenario(snap.scenario);
        if (typeof snap.speed === 'number') setSpeed(snap.speed);
        if (typeof snap.running === 'boolean') setRunning(snap.running);
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('sim:network', onNetwork);
    socket.on('sim:snapshot', onSnapshot);
    if (socket.connected) setConnected(true);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('sim:network', onNetwork);
      socket.off('sim:snapshot', onSnapshot);
    };
  }, []);

  const control = useCallback(async (action, extra) => {
    const res = await SimAPI.control(action, extra);
    if (res.state) {
      if (typeof res.state.running === 'boolean') setRunning(res.state.running);
      if (typeof res.state.speed === 'number') setSpeed(res.state.speed);
      if (res.state.scenario) setScenario(res.state.scenario);
    }
    return res;
  }, []);

  const value = {
    network, metrics, signals, incidents, scenario, speed, running, connected,
    latestRef, prevRef, signalStateRef,
    selected, setSelected,
    control, setNetwork,
  };
  return <SimContext.Provider value={value}>{children}</SimContext.Provider>;
}

export default SimProvider;
