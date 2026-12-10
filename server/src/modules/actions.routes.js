import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { currentUser, requirePermission } from '../auth/middleware.js';
import { PERMISSIONS } from '../auth/permissions.js';
import { doneWithoutTindakLanjut, listValue, statusValue } from '../domain/dropdowns.js';
import { getValueMaps, mapActionStatus, mapMitigation } from '../domain/mappings.js';
import { afterRecordsChanged } from '../domain/records/changes.js';
import { auditContext, diffFields, writeAudit } from '../lib/audit.js';
import { addDaysUtc, todayUtc, toIsoDate } from '../lib/dates.js';
import { badRequest, notFound, parse } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { buildWhere, displayStatusSql, DISPLAY_STATUSES, EMPTY_TOKEN, filterSchema, inList } from './records/query.js';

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
const optText = (max) => z.string().trim().max(max).nullable().optional().transform((v) => (v === '' ? null : v));
const optDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .nullable()
  .optional()
  .transform((v) => (v ? new Date(`${v}T00:00:00.000Z`) : v));

/**
 * Tindak Lanjut and Status are chosen from the dropdown lists (2026-12-09): the choice's name is kept
 * (Tindak Lanjut, Summary Status) and counted as its mitigation path and standard status, exactly as
 * an import does. Other text is accepted and kept as written (not in the list).
 */
const updateSchema = z.object({
  title: optText(255),
  tindakLanjut: optText(100),
  targetDate: optDate,
  summaryStatus: optText(100),
  progressPercent: z.coerce.number().int().min(0).max(100).optional(),
  responsiblePic: optText(150),
  responsibleTeam: optText(100),
  remark: optText(10_000),
  escalationTrigger: optText(150),
  waktuPelaporanTindakLanjut: optText(150),
  note: optText(2000),
});

/** In the app, Done is chosen only once a Tindak Lanjut is set (2026-12-10). */
function checkDoneHasTindakLanjut(maps, summaryStatus, tindakLanjut, existing) {
  const before = existing && { status: existing.sourceStatus, tindakLanjut: existing.tindakLanjutRaw };
  const flag = doneWithoutTindakLanjut('EOS_STATUS', { status: summaryStatus, tindakLanjut }, before, maps.dropdowns);
  if (!flag) return;
  throw badRequest('Done needs a Tindak Lanjut', [flag === 'status' ? { path: 'summaryStatus', message: 'Choose a Tindak Lanjut first' } : { path: 'tindakLanjut', message: 'Done needs a Tindak Lanjut' }]);
}

const TRACKED = ['title', 'mitigationType', 'tindakLanjutRaw', 'targetDate', 'status', 'sourceStatus', 'progressPercent', 'responsiblePic', 'responsibleTeam', 'remark', 'escalationTrigger', 'waktuPelaporanTindakLanjut'];

actionsRouter.patch('/:id', edit, async (req, res) => {
  const user = currentUser(req);
  const { id } = parse(idParam, req.params);
  const body = parse(updateSchema, req.body);
  const existing = await prisma.eosAction.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) throw notFound('Action not found');

  const { note, ...changes } = body;
  delete changes.tindakLanjut;
  delete changes.summaryStatus;
  const maps = await getValueMaps();
  const tindakLanjut = body.tindakLanjut === undefined ? existing.tindakLanjutRaw : listValue('EOS_TINDAK_LANJUT', body.tindakLanjut, maps.dropdowns);
  // Done follows the Tindak Lanjut ("Done Upgrade", 2026-12-10), so either field can change the stored Status.
  const touched = body.tindakLanjut !== undefined || body.summaryStatus !== undefined;
  const summaryStatus = touched ? statusValue('EOS_STATUS', body.summaryStatus === undefined ? existing.sourceStatus : body.summaryStatus, tindakLanjut, maps.dropdowns) : existing.sourceStatus;
  checkDoneHasTindakLanjut(maps, summaryStatus, tindakLanjut, existing);
  const data = { ...changes, updatedById: user.id };
  if (tindakLanjut !== existing.tindakLanjutRaw) {
    data.tindakLanjutRaw = tindakLanjut;
    data.mitigationType = mapMitigation(maps, tindakLanjut);
  }
  if (summaryStatus !== existing.sourceStatus) {
    const status = mapActionStatus(maps, summaryStatus);
    data.sourceStatus = summaryStatus;
    data.status = status;
    data.statusOrigin = 'MANUAL';
    if (status !== existing.status) {
      if (status === 'COMPLETED') {
        data.completedAt = new Date();
        if (changes.progressPercent === undefined) data.progressPercent = 100;
      } else if (existing.status === 'COMPLETED') {
        data.completedAt = null;
      }
    }
  }

  const fieldChanges = diffFields(existing, data, [...TRACKED]);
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
  const { eosRecordId, note, tindakLanjut: tlInput, summaryStatus: statusInput, ...rest } = parse(createSchema, req.body);
  if (!(await prisma.eosRecord.findUnique({ where: { id: eosRecordId }, select: { id: true } }))) throw badRequest('EOS record not found');
  const maps = await getValueMaps();
  const tindakLanjut = listValue('EOS_TINDAK_LANJUT', tlInput, maps.dropdowns);
  const summaryStatus = statusValue('EOS_STATUS', statusInput, tindakLanjut, maps.dropdowns);
  checkDoneHasTindakLanjut(maps, summaryStatus, tindakLanjut, null);
  const status = mapActionStatus(maps, summaryStatus);
  const body = { ...rest, tindakLanjutRaw: tindakLanjut ?? null, mitigationType: mapMitigation(maps, tindakLanjut), sourceStatus: summaryStatus ?? null };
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

/**
 * Deletes an additional action (2026-11-30). The primary follow-up comes from the workbook and
 * cannot be deleted. The action is marked deleted rather than removed, so its history stays in
 * the record's Monitoring history, followed by a "deleted" entry; the audit log keeps every value.
 */
const deleteSchema = z.object({ note: optText(2000) });

actionsRouter.delete('/:id', edit, async (req, res) => {
  const user = currentUser(req);
  const { id } = parse(idParam, req.params);
  const { note } = parse(deleteSchema, req.body ?? {});
  const existing = await prisma.eosAction.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) throw notFound('Action not found');
  if (existing.isPrimary) throw badRequest('The EOS follow-up from the workbook cannot be deleted');

  await prisma.$transaction(async (tx) => {
    await tx.eosAction.update({ where: { id }, data: { deletedAt: new Date(), updatedById: user.id } });
    await tx.eosActionHistory.create({
      data: { actionId: id, changeSetId: randomUUID(), changeType: 'DELETED', note: note ?? null, changedById: user.id },
    });
    await writeAudit(tx, auditContext(req), {
      action: 'ACTION_DELETE',
      entityType: 'eos_action',
      entityId: id,
      summary: `Deleted follow-up action "${existing.title}" of record #${existing.eosRecordId}`,
      changes: [...TRACKED.map((field) => {
        const v = existing[field];
        return { field, oldValue: v instanceof Date ? toIsoDate(v) : v === null ? null : String(v), newValue: null };
      }).filter((c) => c.oldValue !== null), ...(note ? [{ field: 'note', oldValue: null, newValue: note }] : [])],
    });
  });
  await afterRecordsChanged([existing.eosRecordId]);
  res.status(204).end();
});

export { DISPLAY_STATUSES };
