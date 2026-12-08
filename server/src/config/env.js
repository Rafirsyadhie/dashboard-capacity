import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

const SERVER_DIR = path.resolve(import.meta.dirname, '../..');
dotenv.config({ path: path.join(SERVER_DIR, '.env'), quiet: true });

// An empty value (`TLS_CERT_FILE=`) means "not set".
const optionalText = z
  .string()
  .optional()
  .transform((v) => v?.trim() || undefined);
const optionalPort = optionalText.pipe(z.coerce.number().int().min(1).max(65535).optional());

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  // 127.0.0.1 keeps the app on this computer; 0.0.0.0 (or this server's IP) lets other PCs reach it.
  // Unset: 0.0.0.0 when the app serves HTTPS itself, otherwise 127.0.0.1 (see below).
  HOST: optionalText,
  // PEM files; relative paths are resolved from the server folder. Both set = HTTPS.
  TLS_CERT_FILE: optionalText,
  TLS_KEY_FILE: optionalText,
  TLS_KEY_PASSPHRASE: optionalText,
  // With HTTPS on: also answer plain HTTP on this port and redirect it to HTTPS (e.g. 80).
  HTTP_REDIRECT_PORT: optionalPort,
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  APP_TIMEZONE: z.string().default('Asia/Jakarta'),
  SESSION_TTL_HOURS: z.coerce.number().positive().default(12),
  SESSION_IDLE_MINUTES: z.coerce.number().positive().default(120),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  IMPORT_MAX_FILE_MB: z.coerce.number().positive().default(25),
}).superRefine((v, ctx) => {
  if (Boolean(v.TLS_CERT_FILE) !== Boolean(v.TLS_KEY_FILE)) {
    const missing = v.TLS_CERT_FILE ? 'TLS_KEY_FILE' : 'TLS_CERT_FILE';
    ctx.addIssue({ code: 'custom', path: [missing], message: 'Set both TLS_CERT_FILE and TLS_KEY_FILE, or neither' });
  }
  if (v.HTTP_REDIRECT_PORT && !v.TLS_CERT_FILE) {
    ctx.addIssue({ code: 'custom', path: ['HTTP_REDIRECT_PORT'], message: 'Only used together with TLS_CERT_FILE and TLS_KEY_FILE' });
  }
  if (v.HTTP_REDIRECT_PORT && v.HTTP_REDIRECT_PORT === v.PORT) {
    ctx.addIssue({ code: 'custom', path: ['HTTP_REDIRECT_PORT'], message: 'Must differ from PORT' });
  }
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Fail fast with a readable message instead of a stack trace deep in a request.
  console.error('Invalid server configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
export const STORAGE_DIR = path.join(SERVER_DIR, 'storage');

/** Certificate files are named in the configuration (they may still be unused, see tlsEnabled). */
export const tlsConfigured = Boolean(env.TLS_CERT_FILE && env.TLS_KEY_FILE);
/**
 * The server itself terminates HTTPS (instead of a reverse proxy in front of it). Production only:
 * npm run dev (the Vite proxy calls http://) and the tests read the same server/.env and stay on HTTP.
 */
export const tlsEnabled = tlsConfigured && isProduction;
export const resolveServerPath = (p) => path.resolve(SERVER_DIR, p);
// Served over HTTPS means secure cookies and HSTS, whatever COOKIE_SECURE says.
if (tlsEnabled) env.COOKIE_SECURE = true;
// A certificate in the app means it is meant for other computers, so open it to the network unless
// HOST says otherwise. Without one the app stays on this computer (or behind a local reverse proxy).
env.HOST ??= tlsEnabled ? '0.0.0.0' : '127.0.0.1';
const LOOPBACK_HOSTS = ['127.0.0.1', 'localhost', '::1'];
/** Other computers can connect (HOST is not a loopback address). */
export const reachableFromNetwork = !LOOPBACK_HOSTS.includes(env.HOST);
