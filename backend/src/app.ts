import cors from 'cors';
import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import authRoutes from './routes/auth';
import claimsRoutes from './routes/claims';
import healthRoutes from './routes/health';
import policiesRoutes from './routes/policies';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/policies', policiesRoutes);
  app.use('/api/claims', claimsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
