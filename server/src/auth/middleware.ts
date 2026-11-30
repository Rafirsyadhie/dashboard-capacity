import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../lib/http';
import { PERMISSIONS, type PermissionCode } from './permissions';
import { resolveSession, type AuthUser } from './session';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionId?: string;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const resolved = await resolveSession(req);
  if (!resolved) throw new HttpError(401, 'Authentication required');
  req.user = resolved.user;
  req.sessionId = resolved.sessionId;
  next();
}

/** Backend authorisation: every protected route declares the permission it needs. */
export function requirePermission(...required: PermissionCode[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) throw new HttpError(401, 'Authentication required');
    const missing = required.filter((p) => !user.permissions.includes(p));
    if (missing.length > 0) throw new HttpError(403, 'You do not have permission to perform this action');
    next();
  };
}

/**
 * CSRF defence for cookie-authenticated JSON APIs: state-changing requests must carry
 * a custom header. Browsers cannot add it cross-site without a CORS pre-flight, and
 * this API does not enable CORS.
 */
export function requireCsrfHeader(req: Request, _res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('x-requested-with') !== 'XMLHttpRequest') {
    throw new HttpError(403, 'Missing request header');
  }
  next();
}

export function currentUser(req: Request): AuthUser {
  if (!req.user) throw new HttpError(401, 'Authentication required');
  return req.user;
}

/**
 * Whether the user sees recommendations (next step, reasons, suggested start, recommended
 * target or finish). Viewers do not since 2026-11-30; priority, score and phase stay visible.
 */
export function canSeeRecommendations(req: Request): boolean {
  return currentUser(req).permissions.includes(PERMISSIONS.RECOMMENDATIONS_VIEW);
}

/** A copy of the object without the given keys. */
export function withoutKeys<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Omit<T, K> {
  const copy = { ...obj };
  for (const k of keys) delete copy[k];
  return copy;
}
