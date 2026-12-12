import express, { type Express } from 'express';
import { createHealthRouter } from './routes/health.routes';

export function createApp(): Express {
  const app = express();
  app.use(express.json());
  app.use('/api', createHealthRouter());
  return app;
}
