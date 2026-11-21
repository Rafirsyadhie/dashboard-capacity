import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import type { PermissionCode, RoleCode } from './permissions';

export const SESSION_COOKIE = 'eos_sid';

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  email: string | null;
  role: RoleCode;
  roleName: string;
  teamName: string | null;
  permissions: PermissionCode[];
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(res: Response, req: Request, userId: number): Promise<void> {
  const token = randomBytes(32).toString('base64url');
  const ttlMs = env.SESSION_TTL_HOURS * 3_600_000;
  await prisma.userSession.create({
    data: {
      id: hashToken(token),
      userId,
      expiresAt: new Date(Date.now() + ttlMs),
      ipAddress: req.ip?.slice(0, 64) ?? null,
      userAgent: req.get('user-agent')?.slice(0, 255) ?? null,
    },
  });
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    path: '/',
    maxAge: ttlMs,
  });
}

export async function revokeSession(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.[SESSION_COOKIE];
  if (token) {
    await prisma.userSession.updateMany({ where: { id: hashToken(token), revokedAt: null }, data: { revokedAt: new Date() } });
  }
  res.clearCookie(SESSION_COOKIE, { path: '/' });
}

export async function revokeAllSessionsForUser(userId: number): Promise<void> {
  await prisma.userSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

/** Resolve the session cookie to an active user, enforcing absolute and idle expiry. */
export async function resolveSession(req: Request): Promise<{ user: AuthUser; sessionId: string } | null> {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token || typeof token !== 'string') return null;
  const id = hashToken(token);
  const session = await prisma.userSession.findUnique({
    where: { id },
    include: {
      user: { include: { role: { include: { permissions: true } }, team: true } },
    },
  });
  if (!session || session.revokedAt) return null;
  const now = Date.now();
  const idleMs = env.SESSION_IDLE_MINUTES * 60_000;
  if (session.expiresAt.getTime() <= now || session.lastSeenAt.getTime() + idleMs <= now) return null;
  if (!session.user.isActive) return null;

  // Touch at most once a minute to avoid a write on every request.
  if (now - session.lastSeenAt.getTime() > 60_000) {
    await prisma.userSession.update({ where: { id }, data: { lastSeenAt: new Date() } });
  }

  const u = session.user;
  return {
    sessionId: id,
    user: {
      id: u.id,
      username: u.username,
      fullName: u.fullName,
      email: u.email,
      role: u.role.code as RoleCode,
      roleName: u.role.name,
      teamName: u.team?.name ?? null,
      permissions: u.role.permissions.map((p) => p.permissionCode as PermissionCode),
    },
  };
}

export async function purgeExpiredSessions(): Promise<number> {
  const cutoff = new Date(Date.now() - 7 * 86_400_000);
  const { count } = await prisma.userSession.deleteMany({
    where: { OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { lt: cutoff } }] },
  });
  return count;
}
