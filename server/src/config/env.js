import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// load server/.env regardless of cwd
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const bool = (v, d = false) => (v == null ? d : /^(1|true|yes|on)$/i.test(String(v)));
const num = (v, d) => (Number.isFinite(+v) ? +v : d);

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: num(process.env.PORT, 5000),
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5173',

  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/traffic_twin',
  USE_MEMORY_DB: bool(process.env.USE_MEMORY_DB, false),

  JWT_SECRET: process.env.JWT_SECRET || 'dev-insecure-secret-change-me',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',

  OVERPASS_API_URL: process.env.OVERPASS_API_URL || 'https://overpass-api.de/api/interpreter',
  NOMINATIM_URL: process.env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org',
  OSM_USER_AGENT: process.env.OSM_USER_AGENT || 'TrafficTwin/0.1 (educational-digital-twin)',
  OVERPASS_TIMEOUT_MS: num(process.env.OVERPASS_TIMEOUT_MS, 30000),
  OVERPASS_CACHE_TTL_MS: num(process.env.OVERPASS_CACHE_TTL_MS, 86400000),

  SIM_TICK_HZ: num(process.env.SIM_TICK_HZ, 20),
  SIM_BROADCAST_HZ: num(process.env.SIM_BROADCAST_HZ, 10),
};

export const isProd = env.NODE_ENV === 'production';
