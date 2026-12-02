import http from 'node:http';
import { env } from './config/env.js';
import './routes.js';
import { createApp } from './app.js';
import { purgeExpiredSessions } from './auth/session.js';
import { recomputeIfNewDay } from './domain/recommendation/service.js';
import { prisma } from './lib/prisma.js';

const app = createApp();

// Loopback only: the app is not reachable from other computers.
const server = app.listen(env.PORT, '127.0.0.1', () => {
  console.log(`[server] EOS Monitoring API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});
// Windows tries ::1 first for "localhost" and waits ~2 s for a refused IPv6 connection before
// falling back to IPv4, so also answer on the IPv6 loopback. Optional: ignored where IPv6 is off.
const serverV6 = http.createServer(app);
serverV6.on('error', () => undefined);
serverV6.listen(env.PORT, '::1');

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

function shutdown(signal) {
  console.log(`[server] ${signal} received, shutting down`);
  clearInterval(timer);
  serverV6.close();
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
