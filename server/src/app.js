import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env, isProd } from './config/env.js';
import { dbReady } from './config/db.js';
import { notFound, errorHandler } from './middleware/common.js';
import authRoutes from './routes/auth.routes.js';
import geoRoutes from './routes/geo.routes.js';
import simRoutes from './routes/sim.routes.js';

export function createApp() {
  const app = express();
  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(cors({ origin: env.CLIENT_ORIGIN.split(',').map((s) => s.trim()), credentials: true }));
  app.use(express.json({ limit: '12mb' }));
  if (!isProd) app.use(morgan('dev'));

  // light rate limit on external-facing geo endpoints (protect Overpass/Nominatim politeness)
  const geoLimiter = rateLimit({ windowMs: 60_000, max: 60, standardHeaders: true, legacyHeaders: false });

  app.get('/api/health', (_req, res) => res.json({
    ok: true, service: 'traffic-twin', time: new Date().toISOString(),
    db: dbReady() ? 'connected' : 'disconnected',
  }));

  app.use('/api/auth', authRoutes);
  app.use('/api/geo', geoLimiter, geoRoutes);
  app.use('/api/sim', simRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

export default createApp;
