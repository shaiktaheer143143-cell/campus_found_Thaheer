import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { env } from './config/env.js';
import { getDb } from './config/db.js';
import { seedIfEmpty } from './db/seed.js';
import authRoutes from './routes/authRoutes.js';
import itemRoutes from './routes/itemRoutes.js';
import claimRoutes from './routes/claimRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp({ dbPath = env.dbPath, autoSeed = true } = {}) {
  const db = getDb(dbPath);
  if (autoSeed) {
    seedIfEmpty(db);
  }

  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          connectSrc: ["'self'"],
        },
      },
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  app.use('/uploads', express.static(path.join(env.rootDir, 'uploads')));
  app.use(express.static(path.join(env.rootDir, 'public')));

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'Campus Lost and Found Portal API',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/items', itemRoutes);
  app.use('/api/claims', claimRoutes);
  app.use('/api/admin', adminRoutes);

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
