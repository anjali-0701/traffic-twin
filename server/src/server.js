/**
 * server.js
 * -----------------------------------------------------------------------------
 * Entry point. Connects the database (with graceful fallback), starts the HTTP
 * server, wires up Socket.IO and begins driving the simulation loop.
 */
import http from 'http';
import { Server as SocketServer } from 'socket.io';

import { config } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { setupSockets } from './sockets/index.js';
import { simulationService } from './services/simulationService.js';

async function main() {
  await connectDatabase();

  const app = createApp();
  const server = http.createServer(app);

  const io = new SocketServer(server, {
    cors: { origin: config.clientOrigin, methods: ['GET', 'POST'] },
  });
  setupSockets(io);

  // Start the single shared simulation loop and broadcast snapshots.
  simulationService.attach(io);
  simulationService.start(); // begin running immediately so the demo is live

  server.listen(config.port, () => {
    console.log('');
    console.log('🚦  Traffic Twin server is running');
    console.log(`    REST + Socket.IO : http://localhost:${config.port}`);
    console.log(`    Client origin    : ${config.clientOrigin}`);
    console.log(`    Simulation tick  : ${config.simTickHz} Hz`);
    console.log('');
  });
}

main().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
