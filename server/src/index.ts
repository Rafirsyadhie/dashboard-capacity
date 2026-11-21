import { env } from './config/env';
import './routes';
import { createApp } from './app';
import { purgeExpiredSessions } from './auth/session';
import { recomputeIfNewDay } from './domain/recommendation/service';
import { prisma } from './lib/prisma';

const app = createApp();

const server = app.listen(env.PORT, '127.0.0.1', () => {
  console.log(`[server] EOS Monitoring API listening on http://127.0.0.1:${env.PORT} (${env.NODE_ENV})`);
});

async function housekeeping() {
  try {
    await recomputeIfNewDay();
    await purgeExpiredSessions();
  } catch (err) {
    console.error('[housekeeping] failed', err);
  }
}

void housekeeping();
const timer = setInterval(housekeeping, 30 * 60_000);

function shutdown(signal: string) {
  console.log(`[server] ${signal} received, shutting down`);
  clearInterval(timer);
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
