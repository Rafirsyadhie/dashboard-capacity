import { HttpError } from '../lib/http.js';
import { PERMISSIONS } from './permissions.js';
import { resolveSession } from './session.js';

export async function requireAuth(req, _res, next) {
  const resolved = await resolveSession(req);
  if (!resolved) throw new HttpError(401, 'Authentication required');
  req.user = resolved.user;
  req.sessionId = resolved.sessionId;
  next();
}

/** Backend authorisation: every protected route declares the permission it needs. */
export function requirePermission(...required) {
  return (req, _res, next) => {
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
export function requireCsrfHeader(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('x-requested-with') !== 'XMLHttpRequest') {
    throw new HttpError(403, 'Missing request header');
  }
  next();
}

export function currentUser(req) {
  if (!req.user) throw new HttpError(401, 'Authentication required');
  return req.user;
}

/**
 * Whether the user sees recommendations (next step, reasons, suggested start, recommended
 * target or finish). Viewers do not since 2026-11-30; priority, score and phase stay visible.
 */
export function canSeeRecommendations(req) {
  return currentUser(req).permissions.includes(PERMISSIONS.RECOMMENDATIONS_VIEW);
}

/** A copy of the object without the given keys. */
export function withoutKeys(obj, keys) {
  const copy = { ...obj };
  for (const k of keys) delete copy[k];
  return copy;
}
