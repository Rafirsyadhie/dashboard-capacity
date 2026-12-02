import type { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import { Router } from 'express';
import { z } from 'zod';
import { requirePermission } from '../auth/middleware';
import { PERMISSIONS } from '../auth/permissions';
import { parse } from '../lib/http';
import { prisma } from '../lib/prisma';
import { addTableSheet, fileStamp } from './exports/tabular';

export const auditRouter = Router();
auditRouter.use(requirePermission(PERMISSIONS.AUDIT_VIEW));

const querySchema = z.object({
  q: z.string().trim().max(200).optional(),
  action: z.union([z.string(), z.array(z.string())]).optional().transform((v) => (v === undefined ? [] : Array.isArray(v) ? v : [v])),
  entityType: z.string().max(64).optional(),
  entityId: z.string().max(64).optional(),
  userId: z.coerce.number().int().positive().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

function whereFrom(f: z.infer<typeof querySchema>): Prisma.AuditLogWhereInput {
  return {
    ...(f.action.length ? { action: { in: f.action } } : {}),
    ...(f.entityType ? { entityType: f.entityType } : {}),
    ...(f.entityId ? { entityId: f.entityId } : {}),
    ...(f.userId ? { userId: f.userId } : {}),
    ...(f.from || f.to
      ? { createdAt: { ...(f.from ? { gte: new Date(`${f.from}T00:00:00+07:00`) } : {}), ...(f.to ? { lte: new Date(`${f.to}T23:59:59.999+07:00`) } : {}) } }
      : {}),
    ...(f.q ? { OR: [{ summary: { contains: f.q, mode: 'insensitive' } }, { username: { contains: f.q, mode: 'insensitive' } }, { entityId: f.q }] } : {}),
  };
}

auditRouter.get('/', async (req, res) => {
  const f = parse(querySchema, req.query);
  const where = whereFrom(f);
  const [items, total, actions, users] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (f.page - 1) * f.pageSize, take: f.pageSize, include: { changes: true } }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.groupBy({ by: ['action'], _count: true, orderBy: { action: 'asc' } }),
    prisma.user.findMany({ select: { id: true, fullName: true, username: true }, orderBy: { fullName: 'asc' } }),
  ]);
  res.json({ total, page: f.page, pageSize: f.pageSize, items, actions: actions.map((a) => ({ action: a.action, count: a._count })), users });
});

auditRouter.get('/export', async (req, res) => {
  const f = parse(querySchema, req.query);
  const items = await prisma.auditLog.findMany({ where: whereFrom(f), orderBy: { createdAt: 'desc' }, take: 50_000, include: { changes: true } });
  type Row = (typeof items)[number] & { field: string | null; oldValue: string | null; newValue: string | null };
  const rows: Row[] = items.flatMap((l): Row[] =>
    l.changes.length ? l.changes.map((c) => ({ ...l, field: c.fieldName, oldValue: c.oldValue, newValue: c.newValue })) : [{ ...l, field: null, oldValue: null, newValue: null }],
  );
  const wb = new ExcelJS.Workbook();
  addTableSheet(wb, {
    name: 'Audit trail',
    columns: [
      { header: 'Timestamp (UTC)', value: (r: Row) => r.createdAt.toISOString().replace('T', ' ').slice(0, 19), width: 20 },
      { header: 'User', value: (r) => r.username, width: 16 },
      { header: 'Action', value: (r) => r.action, width: 26 },
      { header: 'Entity', value: (r) => r.entityType, width: 18 },
      { header: 'Entity ID', value: (r) => r.entityId, width: 10 },
      { header: 'Summary', value: (r) => r.summary, width: 70 },
      { header: 'Field', value: (r) => r.field, width: 22 },
      { header: 'Previous value', value: (r) => r.oldValue, width: 30 },
      { header: 'New value', value: (r) => r.newValue, width: 30 },
      { header: 'IP address', value: (r) => r.ipAddress, width: 16 },
    ],
    rows,
  });
  res.setHeader('Content-Disposition', `attachment; filename="audit-trail-${fileStamp()}.xlsx"`);
  res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  await wb.xlsx.write(res);
  res.end();
});
