import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { simManager } from '../sim/SimulationManager.js';

/**
 * Socket.IO real-time layer. Clients join the room of a simulation (default) and
 * receive the static network once plus periodic compact snapshots. The backend is
 * authoritative; clients interpolate vehicle positions between snapshots. Control
 * is performed via REST, and the resulting state change is broadcast here.
 */
export function attachSockets(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: env.CLIENT_ORIGIN.split(',').map((s) => s.trim()), credentials: true },
  });
  simManager.setIO(io);

  io.on('connection', (socket) => {
    const simId = 'default';
    socket.join(simManager.room(simId));
    const e = simManager.getDefault();
    // send current network + a first snapshot immediately
    socket.emit('sim:network', e.engine.network.toClientJSON());
    socket.emit('sim:snapshot', { ...e.engine.snapshot({ includeMetrics: true }), scenario: e.scenario, speed: e.speed });

    socket.on('sim:subscribe', (id) => {
      if (typeof id === 'string') {
        socket.join(simManager.room(id));
        const entry = simManager.get(id) || simManager.getDefault();
        socket.emit('sim:network', entry.engine.network.toClientJSON());
      }
    });

    socket.on('disconnect', () => { /* rooms auto-clean */ });
  });

  return io;
}

export default attachSockets;
