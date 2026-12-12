import express, { type Express } from 'express';
import { errorHandler } from './middleware/errorHandler';
import { createHealthRouter } from './routes/health.routes';

export function createApp(): Express {
  const app = express();
  app.use(express.json());
  app.use('/api', createHealthRouter());
  app.use(errorHandler);
  return app;
}
