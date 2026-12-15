/**
 * SimulationContext
 * -----------------------------------------------------------------------------
 * The single source of live state for the whole UI. It:
 *   - opens the Socket.IO connection and receives the static road network once
 *   - receives a snapshot every server tick (~20 Hz)
 *   - keeps the fast-changing vehicle/signal data in REFS (read by the 3D scene
 *     each animation frame and interpolated for smoothness)
 *   - mirrors the slow-changing data (metrics, incidents, signal list, status)
 *     into React state, THROTTLED, so panels update without re-rendering at 20 Hz
 *   - exposes typed control helpers and a tiny toast system
 */
import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { socket } from '../services/socket.js';
import { api } from '../services/api.js';

const Ctx = createContext(null);
export const useSimulation = () => useContext(Ctx);

const UI_THROTTLE_MS = 150;

export function SimulationProvider({ children }) {
  const [connected, setConnected] = useState(false);
  const [network, setNetwork] = useState(null);
  const [ui, setUi] = useState({
    running: true,
    speed: 1,
    volume: 'medium',
    signalMode: 'manual',
    simTime: 0,
    metrics: null,
    signals: [],
    incidents: [],
  });
  const [toasts, setToasts] = useState([]);

  // Refs for the 3D scene (not React state — mutated every tick).
  const curRef = useRef(null);
  const prevRef = useRef(null);
  const tCurRef = useRef(0);
  const tPrevRef = useRef(0);
  const lastUiRef = useRef(0);

  const toast = useCallback((message, kind = 'teal') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  // ── Socket wiring ───────────────────────────────────────────────────────
  useEffect(() => {
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onNetwork = (net) => setNetwork(net);
    const onSnapshot = (snap) => {
      // advance the interpolation buffer
      prevRef.current = curRef.current || snap;
      curRef.current = snap;
      tPrevRef.current = tCurRef.current || performance.now();
      tCurRef.current = performance.now();

      // throttle the React-state mirror for the panels
      const now = performance.now();
      if (now - lastUiRef.current >= UI_THROTTLE_MS) {
        lastUiRef.current = now;
        setUi({
          running: snap.running,
          speed: snap.speed,
          volume: snap.volume,
          signalMode: snap.signalMode,
          simTime: snap.t,
          metrics: snap.metrics,
          signals: snap.signals,
          incidents: snap.incidents,
        });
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

  // ── Controls (REST; the stream reflects the change within a tick) ────────
  const control = useCallback(
    async (action, value) => {
      try {
        await api.control(action, value);
      } catch (e) {
        toast(e.message, 'danger');
      }
    },
    [toast]
  );

  const controls = {
    start: () => { control('start'); toast('Simulation started', 'teal'); },
    pause: () => { control('pause'); toast('Simulation paused', 'gold'); },
    resume: () => { control('resume'); toast('Simulation resumed', 'teal'); },
    reset: (opts) => { control('reset', opts); toast('Simulation reset to initial conditions', 'gold'); },
    setSpeed: (v) => control('speed', v),
    setVolume: (v) => { control('volume', v); toast(`Traffic volume set to ${v}`, 'teal'); },
  };

  const setSignalMode = useCallback(
    async (mode) => {
      try {
        await api.setSignalMode(mode);
        toast(
          mode === 'smart'
            ? 'Smart signal optimization enabled'
            : 'Switched to manual signal timing',
          mode === 'smart' ? 'teal' : 'gold'
        );
      } catch (e) {
        toast(e.message, 'danger');
      }
    },
    [toast]
  );

  const setTiming = useCallback(
    async (nodeId, NS, EW) => {
      try {
        await api.setTiming(nodeId, NS, EW);
        toast('Signal timing updated', 'teal');
      } catch (e) {
        toast(e.message, 'danger');
      }
    },
    [toast]
  );

  const createIncident = useCallback(
    async (spec) => {
      try {
        const inc = await api.createIncident(spec);
        toast(`${inc.label} created`, 'danger');
        return inc;
      } catch (e) {
        toast(e.message, 'danger');
        throw e;
      }
    },
    [toast]
  );

  const resolveIncident = useCallback(
    async (id) => {
      try {
        await api.resolveIncident(id);
        toast('Incident resolved', 'teal');
      } catch (e) {
        toast(e.message, 'danger');
      }
    },
    [toast]
  );

  const value = {
    connected,
    network,
    ...ui,
    curRef,
    prevRef,
    tCurRef,
    tPrevRef,
    controls,
    setSignalMode,
    setTiming,
    createIncident,
    resolveIncident,
    toast,
    toasts,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
