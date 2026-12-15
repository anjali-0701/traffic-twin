/**
 * db.js
 * -----------------------------------------------------------------------------
 * MongoDB connection with a graceful fallback.
 *
 * If MONGODB_URI is set and reachable, we connect with Mongoose and persist
 * results. If it is empty or the connection fails, the app DOES NOT crash — it
 * logs a clear message and switches to an in-memory store (see
 * persistenceService.js). This keeps the project demoable with no setup.
 */

import mongoose from 'mongoose';
import { config } from './env.js';

const state = { connected: false, mode: 'memory' };

export async function connectDatabase() {
  if (!config.mongoUri) {
    console.log('ℹ️  No MONGODB_URI set — using in-memory store (no persistence).');
    state.mode = 'memory';
    return state;
  }
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
    state.connected = true;
    state.mode = 'mongodb';
    console.log('✅ Connected to MongoDB.');
  } catch (err) {
    console.warn(`⚠️  MongoDB connection failed (${err.message}).`);
    console.warn('   Falling back to in-memory store — results will not persist.');
    state.connected = false;
    state.mode = 'memory';
  }
  return state;
}

export function dbState() {
  return { ...state };
}
