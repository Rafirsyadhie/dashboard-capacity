import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { currentUser, requireAuth } from '../auth/middleware.js';
import { hashPassword, passwordPolicyError, verifyPassword } from '../auth/password.js';
import { createSession, resolveSession, revokeAllSessionsForUser, revokeSession } from '../auth/session.js';
import { auditContext, writeAudit } from '../lib/audit.js';
import { HttpError, badRequest, parse } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';

export const authRouter = Router();

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again in a few minutes.' },
});

const loginSchema = z.object({
  username: z.string().trim().min(1).max(50),
  password: z.string().min(1).max(200),
});

authRouter.post('/login', loginLimiter, async (req, res) => {
  const { username, password } = parse(loginSchema, req.body);
  // Usernames ignore case ("Admin" signs in as admin), as they did on MySQL.
  const user = await prisma.user.findFirst({ where: { username: { equals: username, mode: 'insensitive' } } });
  const ctx = { ...auditContext(req), username };
  const invalid = new HttpError(401, 'Invalid username or password');

  if (!user || !user.isActive) {
    // Same response and similar cost as a wrong password, so usernames cannot be probed.
    await verifyPassword(password, 'scrypt$131072$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' + 'A'.repeat(86) + '==').catch(() => false);
    await writeAudit(prisma, ctx, { action: 'LOGIN_FAILED', entityType: 'user', summary: `Failed login for "${username}"` });
    throw invalid;
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new HttpError(423, `Account temporarily locked after repeated failed attempts. Try again after ${user.lockedUntil.toLocaleTimeString('en-GB')}.`);
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    const failed = user.failedLoginCount + 1;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: failed >= MAX_FAILED_ATTEMPTS ? 0 : failed,
        lockedUntil: failed >= MAX_FAILED_ATTEMPTS ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
      },
    });
    await writeAudit(prisma, { ...ctx, userId: user.id }, {
      action: failed >= MAX_FAILED_ATTEMPTS ? 'ACCOUNT_LOCKED' : 'LOGIN_FAILED',
      entityType: 'user',
      entityId: user.id,
      summary: failed >= MAX_FAILED_ATTEMPTS ? `Account "${username}" locked for ${LOCK_MINUTES} minutes` : `Failed login for "${username}"`,
    });
    throw invalid;
  }

  await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await createSession(res, req, user.id);
  await writeAudit(prisma, { ...ctx, userId: user.id }, { action: 'LOGIN', entityType: 'user', entityId: user.id, summary: `User "${username}" signed in` });

  const resolved = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    include: { role: { include: { permissions: true } }, team: true },
  });
  res.json({
    user: {
      id: resolved.id,
      username: resolved.username,
      fullName: resolved.fullName,
      email: resolved.email,
      role: resolved.role.code,
      roleName: resolved.role.name,
      teamName: resolved.team?.name ?? null,
      permissions: resolved.role.permissions.map((p) => p.permissionCode),
    },
  });
});

authRouter.post('/logout', async (req, res) => {
  const resolved = await resolveSession(req);
  await revokeSession(req, res);
  if (resolved) {
    await writeAudit(prisma, { ...auditContext(req), userId: resolved.user.id, username: resolved.user.username }, {
      action: 'LOGOUT',
      entityType: 'user',
      entityId: resolved.user.id,
      summary: `User "${resolved.user.username}" signed out`,
    });
  }
  res.status(204).end();
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: currentUser(req) });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(1).max(200),
});

// Same limiter as login: a stolen session must not be usable to guess the current password.
authRouter.post('/change-password', loginLimiter, requireAuth, async (req, res) => {
  const me = currentUser(req);
  const { currentPassword, newPassword } = parse(changePasswordSchema, req.body);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: me.id } });
  if (!(await verifyPassword(currentPassword, user.passwordHash))) throw badRequest('Current password is incorrect');
  const policy = passwordPolicyError(newPassword);
  if (policy) throw badRequest(policy);
  if (newPassword === currentPassword) throw badRequest('The new password must be different from the current password');
  await prisma.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(newPassword), passwordChangedAt: new Date() } });
  await revokeAllSessionsForUser(me.id);
  await createSession(res, req, me.id);
  await writeAudit(prisma, auditContext(req), { action: 'PASSWORD_CHANGED', entityType: 'user', entityId: me.id, summary: `User "${me.username}" changed their password` });
  res.json({ ok: true });
});
