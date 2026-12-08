import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express, { Router } from 'express';
import helmet from 'helmet';
import { requireAuth, requireCsrfHeader } from './auth/middleware.js';
import { env, isProduction } from './config/env.js';
import { errorHandler, HttpError } from './lib/http.js';
import { prisma } from './lib/prisma.js';
import { withPatchingScoring } from './domain/patching-scoring.js';
import { authRouter } from './modules/auth.routes.js';

/** Feature routers are registered here as each module is added. */
export const apiRouters = [];

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  // Over plain HTTP (local laptop use) HSTS and upgrade-insecure-requests must stay off,
  // or browsers would try to switch the app to HTTPS. COOKIE_SECURE=true means HTTPS.
  const https = env.COOKIE_SECURE;
  app.use(
    helmet({
      contentSecurityPolicy: isProduction ? { directives: { upgradeInsecureRequests: https ? [] : null } } : false,
      strictTransportSecurity: https,
    }),
  );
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
  // Patching priorities are computed in SQL from the scoring set in Settings; keep it fresh.
  protectedApi.use(withPatchingScoring);
  for (const { path: p, router } of apiRouters) protectedApi.use(p, router);
  app.use('/api', protectedApi);

  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Endpoint not found')));

  // The API also serves the built React app whenever a build exists, whatever NODE_ENV says.
  // Without a build (development), send the browser to the Vite dev server instead of a bare 404.
  const clientDist = path.resolve(import.meta.dirname, '../../client/dist');
  if (fs.existsSync(path.join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  } else if (!isProduction) {
    app.get('/{*splat}', (req, res) => res.redirect(`http://localhost:5173${req.originalUrl}`));
  }

  app.use(errorHandler);
  return app;
}
