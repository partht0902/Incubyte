import express, { type Express } from 'express';
import { AuthController } from './controllers/auth.controller';
import { errorHandler } from './middleware/errorHandler';
import { createAuthRouter } from './routes/auth.routes';
import { createHealthRouter } from './routes/health.routes';
import type { AuthService } from './services/auth.service';

export interface AppDependencies {
  authService?: AuthService;
  jwtSecret?: string;
}

export function createApp(deps: AppDependencies = {}): Express {
  const app = express();
  app.use(express.json());

  app.use('/api', createHealthRouter());

  if (deps.authService) {
    const authController = new AuthController(deps.authService);
    app.use('/api/auth', createAuthRouter(authController));
  }

  app.use(errorHandler);
  return app;
}
