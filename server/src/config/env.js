/**
 * env.js
 * -----------------------------------------------------------------------------
 * Loads environment variables (from server/.env if present) and exposes a
 * single, typed config object. Every value has a safe default so the app runs
 * with zero configuration.
 */

import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: Number(process.env.PORT) || 5050,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI || '', // empty => in-memory fallback
  simTickHz: Number(process.env.SIM_TICK_HZ) || 20,
};
