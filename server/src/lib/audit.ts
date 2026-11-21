import type { Request } from 'express';
import type { Db } from './prisma';

export interface AuditContext {
  userId: number | null;
  username: string | null;
  ipAddress: string | null;
  userAgent: string | null;
}

export interface FieldChange {
  field: string;
  oldValue: string | null;
  newValue: string | null;
}

export function auditContext(req: Request): AuditContext {
  return {
    userId: req.user?.id ?? null,
    username: req.user?.username ?? null,
    ipAddress: req.ip?.slice(0, 64) ?? null,
    userAgent: req.get('user-agent')?.slice(0, 255) ?? null,
  };
}

export const SYSTEM_AUDIT: AuditContext = { userId: null, username: 'system', ipAddress: null, userAgent: null };

export function stringifyValue(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return v.toISOString().endsWith('T00:00:00.000Z') ? v.toISOString().slice(0, 10) : v.toISOString();
  return String(v);
}

/** Field-by-field difference between two plain objects, limited to the given keys. */
export function diffFields<T extends Record<string, unknown>>(before: Partial<T>, after: Partial<T>, keys: (keyof T)[]): FieldChange[] {
  const changes: FieldChange[] = [];
  for (const key of keys) {
    if (!(key in after)) continue;
    const oldValue = stringifyValue(before[key]);
    const newValue = stringifyValue(after[key]);
    if (oldValue !== newValue) changes.push({ field: String(key), oldValue, newValue });
  }
  return changes;
}

export async function writeAudit(
  db: Db,
  ctx: AuditContext,
  entry: { action: string; entityType: string; entityId?: string | number | null; summary: string; changes?: FieldChange[] },
): Promise<void> {
  await db.auditLog.create({
    data: {
      userId: ctx.userId,
      username: ctx.username,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId === undefined || entry.entityId === null ? null : String(entry.entityId),
      summary: entry.summary.slice(0, 500),
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
      changes: entry.changes?.length
        ? { create: entry.changes.map((c) => ({ fieldName: c.field.slice(0, 64), oldValue: c.oldValue, newValue: c.newValue })) }
        : undefined,
    },
  });
}
