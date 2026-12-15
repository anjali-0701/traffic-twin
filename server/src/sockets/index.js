/**
 * sockets/index.js
 * -----------------------------------------------------------------------------
 * Socket.IO gateway. The server streams one 'sim:snapshot' per tick (handled in
 * simulationService). Here we only handle a new client joining: we immediately
 * send the static road network and the latest snapshot so it can render at once.
 *
 * Controls are exposed over REST (see routes), but we also accept them over the
 * socket for lower latency; both paths mutate the same single engine.
 */
import { simulationService } from '../services/simulationService.js';

export function setupSockets(io) {
  io.on('connection', (socket) => {
    // Bootstrap the newcomer.
    socket.emit('sim:network', simulationService.getNetwork());
    socket.emit('sim:snapshot', simulationService.getSnapshot());

    socket.on('sim:control', (msg = {}) => {
      const { action, value } = msg;
      try {
        switch (action) {
          case 'start': simulationService.start(); break;
          case 'pause': simulationService.pause(); break;
          case 'resume': simulationService.resume(); break;
          case 'reset': simulationService.reset(value || {}); break;
          case 'speed': simulationService.setSpeed(value); break;
          case 'volume': simulationService.setVolume(value); break;
          case 'signalMode': simulationService.setSignalMode(value); break;
          default: break;
        }
      } catch {
        /* ignore malformed control messages */
      }
    });
  });
}
