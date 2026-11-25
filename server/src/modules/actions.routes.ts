import { randomUUID } from 'node:crypto';
import { Prisma, type ActionStatus, type MitigationType } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { currentUser, requirePermission } from '../auth/middleware';
import { PERMISSIONS } from '../auth/permissions';
import { MITIGATION_LABEL } from '../domain/defaults';
import { afterRecordsChanged } from '../domain/records/changes';
import { auditContext, diffFields, writeAudit } from '../lib/audit';
import { addDaysUtc, todayUtc, toIsoDate } from '../lib/dates';
import { badRequest, notFound, parse } from '../lib/http';
import { prisma } from '../lib/prisma';
import { buildWhere, displayStatusSql, DISPLAY_STATUSES, EMPTY_TOKEN, filterSchema, inList, MITIGATIONS, type RecordFilters } from './records/query';

export const actionsRouter = Router();

const view = requirePermission(PERMISSIONS.RECORDS_VIEW);
const edit = requirePermission(PERMISSIONS.ACTIONS_EDIT);

// The Follow-up Management page and its list endpoints were removed on 2026-11-25 (the project
// owner's request). Follow-ups are updated from the EOS pages and the record page.

const idParam = z.object({ id: z.coerce.number().int().positive() });

actionsRouter.get('/:id/history', view, async (req, res) => {
  const { id } = parse(idParam, req.params);
  const rows = await prisma.eosActionHistory.findMany({
    where: { actionId: id },
    orderBy: [{ changedAt: 'desc' }, { id: 'desc' }],
    include: { changedBy: { select: { fullName: true } } },
  });
  res.json(rows.map((h) => ({ ...h, changedBy: h.changedBy?.fullName ?? 'System' })));
});

// ---------------------------------------------------------------------------
// Create / update (Capacity Management only)
// ---------------------------------------------------------------------------
const settableStatus = z.enum(['NOT_STARTED', 'IN_PROGRESS', 'PENDING', 'ON_HOLD', 'COMPLETED']);
const optText = (max: number) => z.string().trim().max(max).nullable().optional().transform((v) => (v === '' ? null : v));
const optDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .nullable()
  .optional()
  .transform((v) => (v ? new Date(`${v}T00:00:00.000Z`) : v));

const updateSchema = z.object({
  title: optText(255),
  mitigationType: z.enum(MITIGATIONS).optional(),
  targetDate: optDate,
  status: settableStatus.optional(),
  progressPercent: z.coerce.number().int().min(0).max(100).optional(),
  responsiblePic: optText(150),
  responsibleTeam: optText(100),
  remark: optText(10_000),
  escalationTrigger: optText(150),
  waktuPelaporanTindakLanjut: optText(150),
  note: optText(2000),
});

const TRACKED = ['title', 'mitigationType', 'tindakLanjutRaw', 'targetDate', 'status', 'progressPercent', 'responsiblePic', 'responsibleTeam', 'remark', 'escalationTrigger', 'waktuPelaporanTindakLanjut'] as const;

actionsRouter.patch('/:id', edit, async (req, res) => {
  const user = currentUser(req);
  const { id } = parse(idParam, req.params);
  const body = parse(updateSchema, req.body);
  const existing = await prisma.eosAction.findUnique({ where: { id } });
  if (!existing) throw notFound('Action not found');

  const { note, ...changes } = body;
  const data: Prisma.EosActionUncheckedUpdateInput = { ...changes, updatedById: user.id };
  if (changes.mitigationType && changes.mitigationType !== existing.mitigationType) {
    data.tindakLanjutRaw = changes.mitigationType === 'UNDECIDED' ? null : MITIGATION_LABEL[changes.mitigationType as MitigationType].split(' / ').pop()!;
  }
  if (changes.status && changes.status !== existing.status) {
    data.statusOrigin = 'MANUAL';
    if (changes.status === 'COMPLETED') {
      data.completedAt = new Date();
      if (changes.progressPercent === undefined) data.progressPercent = 100;
    } else if (existing.status === 'COMPLETED') {
      data.completedAt = null;
    }
  }

  const fieldChanges = diffFields(existing as unknown as Record<string, unknown>, data as Record<string, unknown>, [...TRACKED]);
  if (fieldChanges.length === 0 && !note) return res.json({ id, changed: [] });

  await prisma.$transaction(async (tx) => {
    await tx.eosAction.update({ where: { id }, data });
    const changeSetId = randomUUID();
    if (fieldChanges.length) {
      await tx.eosActionHistory.createMany({
        data: fieldChanges.map((c, i) => ({
          actionId: id, changeSetId, changeType: 'UPDATED', fieldName: c.field, oldValue: c.oldValue, newValue: c.newValue,
          note: i === 0 ? (note ?? null) : null, changedById: user.id,
        })),
      });
    } else if (note) {
      await tx.eosActionHistory.create({ data: { actionId: id, changeSetId, changeType: 'COMMENT', note, changedById: user.id } });
    }
    const statusChanged = fieldChanges.some((c) => c.field === 'status');
    const targetChanged = fieldChanges.some((c) => c.field === 'targetDate');
    await writeAudit(tx, auditContext(req), {
      action: statusChanged ? 'ACTION_STATUS_CHANGE' : targetChanged ? 'ACTION_TARGET_DATE_CHANGE' : fieldChanges.length ? 'ACTION_UPDATE' : 'ACTION_COMMENT',
      entityType: 'eos_action',
      entityId: id,
      summary: `Follow-up #${id} of record #${existing.eosRecordId}: ${fieldChanges.map((c) => c.field).join(', ') || 'comment added'}`,
      changes: note ? [...fieldChanges, { field: 'note', oldValue: null, newValue: note }] : fieldChanges,
    });
  });
  await afterRecordsChanged([existing.eosRecordId]);
  res.json({ id, changed: fieldChanges });
});

const createSchema = updateSchema.extend({
  eosRecordId: z.coerce.number().int().positive(),
  title: z.string().trim().min(1).max(255),
});

actionsRouter.post('/', edit, async (req, res) => {
  const user = currentUser(req);
  const { eosRecordId, note, ...body } = parse(createSchema, req.body);
  if (!(await prisma.eosRecord.findUnique({ where: { id: eosRecordId }, select: { id: true } }))) throw badRequest('EOS record not found');
  const status = (body.status ?? 'NOT_STARTED') as ActionStatus;
  const action = await prisma.$transaction(async (tx) => {
    const created = await tx.eosAction.create({
      data: {
        ...body,
        targetDate: body.targetDate ?? null,
        status,
        statusOrigin: 'MANUAL',
        completedAt: status === 'COMPLETED' ? new Date() : null,
        eosRecordId,
        isPrimary: false,
        createdById: user.id,
        updatedById: user.id,
      },
    });
    await tx.eosActionHistory.create({
      data: { actionId: created.id, changeSetId: randomUUID(), changeType: 'CREATED', note: note ?? `Action "${body.title}" created`, changedById: user.id },
    });
    await writeAudit(tx, auditContext(req), {
      action: 'ACTION_CREATE',
      entityType: 'eos_action',
      entityId: created.id,
      summary: `Created follow-up action "${body.title}" for record #${eosRecordId}`,
      changes: Object.entries(body).map(([field, v]) => ({ field, oldValue: null, newValue: v instanceof Date ? toIsoDate(v) : v === undefined || v === null ? null : String(v) })),
    });
    return created;
  });
  await afterRecordsChanged([eosRecordId]);
  res.status(201).json({ id: action.id });
});

export { DISPLAY_STATUSES };
