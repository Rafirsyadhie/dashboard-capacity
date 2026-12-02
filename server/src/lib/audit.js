export function auditContext(req) {
  return {
    userId: req.user?.id ?? null,
    username: req.user?.username ?? null,
    ipAddress: req.ip?.slice(0, 64) ?? null,
    userAgent: req.get('user-agent')?.slice(0, 255) ?? null,
  };
}

export const SYSTEM_AUDIT = { userId: null, username: 'system', ipAddress: null, userAgent: null };

export function stringifyValue(v) {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return v.toISOString().endsWith('T00:00:00.000Z') ? v.toISOString().slice(0, 10) : v.toISOString();
  return String(v);
}

/** Field-by-field difference between two plain objects, limited to the given keys. */
export function diffFields(before, after, keys) {
  const changes = [];
  for (const key of keys) {
    if (!(key in after)) continue;
    const oldValue = stringifyValue(before[key]);
    const newValue = stringifyValue(after[key]);
    if (oldValue !== newValue) changes.push({ field: String(key), oldValue, newValue });
  }
  return changes;
}

export async function writeAudit(
  db,
  ctx,
  entry,
) {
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
