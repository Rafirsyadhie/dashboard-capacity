import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express, { Router } from 'express';
import helmet from 'helmet';
import { requireAuth, requireCsrfHeader } from './auth/middleware';
import { isProduction } from './config/env';
import { errorHandler, HttpError } from './lib/http';
import { prisma } from './lib/prisma';
import { authRouter } from './modules/auth.routes';

/** Feature routers are registered here as each module is added. */
export const apiRouters: { path: string; router: Router }[] = [];

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  app.use(helmet({ contentSecurityPolicy: isProduction ? undefined : false }));
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  app.get('/api/health', async (_req, res) => {
    const started = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'up', latencyMs: Date.now() - started });
  });

  app.use('/api', requireCsrfHeader);
  app.use('/api/auth', authRouter);

  const protectedApi = Router();
  protectedApi.use(requireAuth);
  for (const { path: p, router } of apiRouters) protectedApi.use(p, router);
  app.use('/api', protectedApi);

  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Endpoint not found')));

  // In production the API also serves the built React app.
  const clientDist = path.resolve(__dirname, '../../client/dist');
  if (isProduction && fs.existsSync(clientDist)) {
    app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
