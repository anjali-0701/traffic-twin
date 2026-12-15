import mongoose from 'mongoose';
import { env, isProd } from './env.js';

let memoryServer = null;

/**
 * Connect to MongoDB.
 *
 * - If USE_MEMORY_DB is set (dev only), start an in-process `mongodb-memory-server`
 *   — a REAL mongod binary speaking the real wire protocol, not a mock. Data is
 *   not persisted across restarts; this is purely a zero-install dev convenience.
 * - Otherwise connect to MONGODB_URI (local mongod or MongoDB Atlas).
 *
 * The server can also run DB-less (simulation + geo still work) if the connection
 * fails and ALLOW_DBLESS is implied in development — we log clearly and continue,
 * because the live digital twin does not strictly require persistence to run.
 */
export async function connectDB() {
  mongoose.set('strictQuery', true);

  let uri = env.MONGODB_URI;
  if (env.USE_MEMORY_DB && !isProd) {
    try {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
      uri = memoryServer.getUri('traffic_twin');
      console.log('🗄️  Using in-process mongodb-memory-server (dev, non-persistent)');
    } catch (err) {
      console.error('⚠️  Could not start mongodb-memory-server:', err.message);
      console.error('   (first run downloads a mongod binary and needs internet access)');
      if (isProd) throw err;
      console.error('   Continuing WITHOUT persistence (dev). Auth & saved areas disabled.');
      return { connected: false, memory: false };
    }
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    const where = env.USE_MEMORY_DB ? 'memory-server' : uri.replace(/\/\/[^@]*@/, '//***@');
    console.log(`🗄️  MongoDB connected (${where})`);
    return { connected: true, memory: !!memoryServer };
  } catch (err) {
    console.error('⚠️  MongoDB connection failed:', err.message);
    if (isProd) throw err;
    console.error('   Continuing WITHOUT persistence (dev). Auth & saved areas will not work.');
    console.error('   Fix: set USE_MEMORY_DB=true in server/.env, or provide a MONGODB_URI (Atlas/local).');
    return { connected: false, memory: false };
  }
}

export async function disconnectDB() {
  await mongoose.connection.close().catch(() => {});
  if (memoryServer) await memoryServer.stop().catch(() => {});
}

export function dbReady() {
  return mongoose.connection.readyState === 1;
}
