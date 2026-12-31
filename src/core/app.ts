import './asyncErrors';
import express, { Application } from 'express';
import { requestLogger } from './middlewares/requestLogger';
import { errorHandler } from './middlewares/errorHandler';
import apiRoutes from '../api/routes';

export function createApp(): Application {
  const app = express();

  // Body parsing middleware
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Request logging
  app.use(requestLogger);

  // API routes (includes /health, /spec, etc.)
  app.use('/api', apiRoutes);

  // Legacy routes for backwards compatibility
  app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Error handling middleware (must be last)
  app.use(errorHandler);

  return app;
}

export default createApp;
