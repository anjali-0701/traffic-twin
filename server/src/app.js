/**
 * app.js
 * -----------------------------------------------------------------------------
 * Builds and configures the Express application (middleware + routes). Kept
 * separate from server.js so the app can be imported for testing without
 * starting the network loop.
 */
import express from 'express';
import cors from 'cors';

import { config } from './config/env.js';
import { requestLogger } from './middleware/requestLogger.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import apiRoutes from './routes/index.js';

export function createApp() {
  const app = express();

  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json());
  app.use(requestLogger);

  app.get('/', (req, res) =>
    res.json({ name: 'Traffic Twin API', docs: '/api/health' })
  );
  app.use('/api', apiRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
