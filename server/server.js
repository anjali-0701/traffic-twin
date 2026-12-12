import http from 'node:http';
import { env } from './src/config/env.js';
import { connectDB, disconnectDB } from './src/config/db.js';
import { createApp } from './src/app.js';
import { attachSockets } from './src/sockets/index.js';
import { simManager } from './src/sim/SimulationManager.js';
import { TrafficSnapshot } from './src/models/TrafficSnapshot.js';
import { TrafficAlert } from './src/models/TrafficAlert.js';

async function main() {
  const dbStatus = await connectDB();
  simManager.setModels({ TrafficSnapshot, TrafficAlert });

  const app = createApp();
  const server = http.createServer(app);
  attachSockets(server);

  // start the default live simulation (synthetic sample until a real area is loaded)
  simManager.getDefault();

  server.listen(env.PORT, () => {
    console.log('\n🚦 Traffic Twin backend');
    console.log(`   API      : http://localhost:${env.PORT}/api/health`);
    console.log(`   Socket.IO: ws://localhost:${env.PORT}`);
    console.log(`   Client   : ${env.CLIENT_ORIGIN}`);
    console.log(`   Database : ${dbStatus.connected ? (dbStatus.memory ? 'memory-server' : 'connected') : 'DISCONNECTED (dev, no persistence)'}`);
    console.log(`   Sim      : default simulation running (${simManager.getDefault().engine.network.meta.source} network)\n`);
  });

  const shutdown = async (sig) => {
    console.log(`\n${sig} received — shutting down...`);
    server.close();
    await disconnectDB();
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
