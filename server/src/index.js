import http from 'node:http';
import https from 'node:https';
import { env, reachableFromNetwork, tlsConfigured, tlsEnabled } from './config/env.js';
import './routes.js';
import { createApp } from './app.js';
import { purgeExpiredSessions } from './auth/session.js';
import { recomputeIfNewDay } from './domain/recommendation/service.js';
import { prisma } from './lib/prisma.js';
import { loadTlsOptions } from './lib/tls.js';

const app = createApp();
const tlsOptions = loadTlsOptions();
if (tlsConfigured && !tlsEnabled) {
  console.log(`[server] TLS_CERT_FILE is set but only used with NODE_ENV=production; serving http (${env.NODE_ENV})`);
}
const scheme = tlsOptions ? 'https' : 'http';
const createServer = (handler) => (tlsOptions ? https.createServer(tlsOptions, handler) : http.createServer(handler));

function exitOnListenError(port) {
  return (err) => {
    const why =
      err.code === 'EADDRINUSE'
        ? `port ${port} is already used by another program`
        : err.code === 'EADDRNOTAVAIL'
          ? `HOST=${env.HOST} is not an address of this computer`
          : err.code === 'EACCES'
            ? `no permission to use port ${port}`
            : err.message;
    console.error(`[server] cannot listen on ${env.HOST}:${port}: ${why}`);
    process.exit(1);
  };
}

// HOST=127.0.0.1 keeps the app on this computer; 0.0.0.0 opens it to the network (see config/env.js).
const server = createServer(app);
server.on('error', exitOnListenError(env.PORT));
server.listen(env.PORT, env.HOST, () => {
  const where = !reachableFromNetwork
    ? 'this computer only'
    : env.HOST === '0.0.0.0'
      ? 'open to other computers'
      : `open to other computers at ${env.HOST}`;
  console.log(`[server] EOS Monitoring API listening on ${scheme}://localhost:${env.PORT} (${where}, ${env.NODE_ENV})`);
});
// Windows tries ::1 first for "localhost" and waits ~2 s for a refused IPv6 connection before
// falling back to IPv4, so also answer on the IPv6 loopback. Optional: ignored where IPv6 is off.
const serverV6 = createServer(app);
serverV6.on('error', () => undefined);
serverV6.listen(env.PORT, '::1');

// Plain-HTTP port that only sends browsers on to the HTTPS address.
let redirectServer = null;
if (tlsOptions && env.HTTP_REDIRECT_PORT) {
  const portSuffix = env.PORT === 443 ? '' : `:${env.PORT}`;
  redirectServer = http.createServer((req, res) => {
    const host = (req.headers.host ?? '').replace(/:\d+$/, '');
    if (!host) {
      res.writeHead(400).end();
      return;
    }
    res.writeHead(301, { Location: `https://${host}${portSuffix}${req.url}` }).end();
  });
  redirectServer.on('error', exitOnListenError(env.HTTP_REDIRECT_PORT));
  redirectServer.listen(env.HTTP_REDIRECT_PORT, env.HOST, () => {
    console.log(`[server] http on port ${env.HTTP_REDIRECT_PORT} redirects to https`);
  });
}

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
  redirectServer?.close();
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
