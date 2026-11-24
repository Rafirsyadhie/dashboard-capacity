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

const ACTION_FROM = Prisma.sql`
  FROM eos_actions act
  JOIN eos_records r ON r.id = act.eos_record_id
  JOIN infrastructure_assets a ON a.id = r.asset_id
  LEFT JOIN applications app ON app.id = r.application_id
  LEFT JOIN os_details od ON od.eos_record_id = r.id
  LEFT JOIN database_details dd ON dd.eos_record_id = r.id
  LEFT JOIN eos_actions pa ON pa.eos_record_id = r.id AND pa.is_primary = 1
  LEFT JOIN eos_recommendations rec ON rec.eos_record_id = r.id
  LEFT JOIN users u ON u.id = act.updated_by`;

const VIEWS = ['all', 'overdue', 'attention', 'escalated', 'dueSoon', 'completed'] as const;

const listSchema = z.object({
  view: z.enum(VIEWS).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
  sort: z.enum(['targetDate', 'eosDate', 'priority', 'updatedAt', 'status']).default('targetDate'),
  dir: z.enum(['asc', 'desc']).optional(),
  responsible: z.string().trim().max(150).optional(),
});

function viewCondition(v: (typeof VIEWS)[number], today: Date): Prisma.Sql {
  const status = displayStatusSql(today, 'act');
  switch (v) {
    case 'overdue':
      return Prisma.sql`${status} = 'OVERDUE'`;
    case 'attention':
      return Prisma.sql`${status} = 'REQUIRES_ATTENTION'`;
    case 'escalated':
      return Prisma.sql`act.escalation_trigger IS NOT NULL AND act.escalation_trigger <> '' AND act.status <> 'COMPLETED'`;
    case 'dueSoon':
      return Prisma.sql`act.status <> 'COMPLETED' AND act.target_date BETWEEN ${today} AND ${addDaysUtc(today, 30)}`;
    case 'completed':
      return Prisma.sql`act.status = 'COMPLETED'`;
    default:
      return Prisma.sql`1 = 1`;
  }
}

/** Record-level filters plus action-level ones applied to the action row itself. */
function actionWhere(query: unknown, today: Date) {
  return actionWhereFor(parse(filterSchema, query), today);
}

function actionWhereFor(f: RecordFilters, today: Date) {
  const actionLevel: Prisma.Sql[] = [];
  if (f.mitigationType.length) actionLevel.push(Prisma.sql`act.mitigation_type IN (${Prisma.join(f.mitigationType)})`);
  if (f.actionStatus.length) actionLevel.push(Prisma.sql`${displayStatusSql(today, 'act')} IN (${Prisma.join(f.actionStatus)})`);
  const trigger = inList(Prisma.sql`act.escalation_trigger`, f.escalationTrigger);
  if (trigger) actionLevel.push(trigger);
  const base = buildWhere({ ...f, mitigationType: [], actionStatus: [], escalationTrigger: [] }, today);
  return { base, actionLevel };
}

/** The tab (view) and the "responsible" search, shared by the list and its filter counts. */
function scopeConditions(v: (typeof VIEWS)[number], responsible: string | undefined, today: Date): Prisma.Sql[] {
  const extra = [viewCondition(v, today)];
  if (responsible) extra.push(Prisma.sql`(act.responsible_pic LIKE ${`%${responsible}%`} OR act.responsible_team LIKE ${`%${responsible}%`} OR r.pic LIKE ${`%${responsible}%`})`);
  return extra;
}

function combine(base: Prisma.Sql, extra: Prisma.Sql[]): Prisma.Sql {
  if (extra.length === 0) return base;
  const joined = Prisma.join(extra, ' AND ');
  return base === Prisma.empty || base.sql === '' ? Prisma.sql`WHERE ${joined}` : Prisma.sql`${base} AND ${joined}`;
}

actionsRouter.get('/', view, async (req, res) => {
  const today = todayUtc();
  const { view: v, page, pageSize, sort, dir, responsible } = parse(listSchema, req.query);
  const { base, actionLevel } = actionWhere(req.query, today);
  const where = combine(base, [...actionLevel, ...scopeConditions(v, responsible, today)]);
  const sortExpr = {
    targetDate: Prisma.sql`act.target_date`,
    eosDate: Prisma.sql`r.eos_date`,
    priority: Prisma.sql`rec.score`,
    updatedAt: Prisma.sql`act.updated_at`,
    status: displayStatusSql(today, 'act'),
  }[sort];
  const d = (dir ?? (sort === 'priority' || sort === 'updatedAt' ? 'desc' : 'asc')) === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;

  const [rows, count] = await Promise.all([
    prisma.$queryRaw<Record<string, unknown>[]>`
      SELECT act.id, act.is_primary, act.title, act.mitigation_type, act.tindak_lanjut_raw, act.target_date, act.status, act.source_status,
        act.progress_percent, act.responsible_pic, act.responsible_team, act.remark, act.escalation_trigger,
        act.waktu_pelaporan_tindak_lanjut, act.updated_at, u.full_name AS updated_by,
        ${displayStatusSql(today, 'act')} AS display_status,
        DATEDIFF(act.target_date, ${today}) AS days_to_target,
        r.id AS record_id, r.category, a.asset_name, a.ip_address_normalized, a.ip_address, app.name AS application,
        r.criticality, r.pic, r.support_group, r.eos_date, DATEDIFF(r.eos_date, ${today}) AS days_to_eos,
        rec.priority, od.os_normalized, dd.db_name, r.hardware_vendor, r.hardware_model
      ${ACTION_FROM} ${where}
      ORDER BY (${sortExpr}) IS NULL, ${sortExpr} ${d}, act.id ${d}
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n ${ACTION_FROM} ${where}`,
  ]);

  res.json({
    total: Number(count[0]?.n ?? 0),
    page,
    pageSize,
    items: rows.map((r) => ({
      id: Number(r.id),
      isPrimary: Boolean(Number(r.is_primary)),
      title: r.title,
      mitigationType: r.mitigation_type,
      tindakLanjutRaw: r.tindak_lanjut_raw,
      targetDate: r.target_date instanceof Date ? toIsoDate(r.target_date) : null,
      daysToTarget: r.days_to_target === null ? null : Number(r.days_to_target),
      status: r.status,
      sourceStatus: r.source_status,
      displayStatus: r.display_status,
      progressPercent: Number(r.progress_percent ?? 0),
      responsiblePic: r.responsible_pic,
      responsibleTeam: r.responsible_team,
      remark: r.remark,
      escalationTrigger: r.escalation_trigger,
      waktuPelaporanTindakLanjut: r.waktu_pelaporan_tindak_lanjut,
      updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : null,
      updatedBy: r.updated_by,
      record: {
        id: Number(r.record_id),
        category: r.category,
        assetName: r.asset_name,
        ip: r.ip_address_normalized ?? r.ip_address,
        application: r.application,
        criticality: r.criticality,
        pic: r.pic,
        supportGroup: r.support_group,
        eosDate: r.eos_date instanceof Date ? toIsoDate(r.eos_date) : null,
        daysToEos: r.days_to_eos === null ? null : Number(r.days_to_eos),
        priority: r.priority,
        label: r.category === 'OS' ? r.os_normalized : r.category === 'DB' ? r.db_name : [r.hardware_vendor, r.hardware_model].filter(Boolean).join(' '),
      },
    })),
  });
});

/** Counts for the Follow-up Management tabs, respecting the same filters. */
actionsRouter.get('/summary', view, async (req, res) => {
  const today = todayUtc();
  const { base, actionLevel } = actionWhere(req.query, today);
  const status = displayStatusSql(today, 'act');
  const rows = await prisma.$queryRaw<Record<string, bigint>[]>`
    SELECT COUNT(*) AS total,
      SUM(${status} = 'OVERDUE') AS overdue,
      SUM(${status} = 'REQUIRES_ATTENTION') AS attention,
      SUM(act.escalation_trigger IS NOT NULL AND act.escalation_trigger <> '' AND act.status <> 'COMPLETED') AS escalated,
      SUM(act.status <> 'COMPLETED' AND act.target_date BETWEEN ${today} AND ${addDaysUtc(today, 30)}) AS dueSoon,
      SUM(act.status = 'COMPLETED') AS completed,
      SUM(${status} = 'IN_PROGRESS') AS inProgress
    ${ACTION_FROM} ${combine(base, actionLevel)}`;
  const r = rows[0] ?? {};
  res.json(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Number(v ?? 0)])));
});

/**
 * Filter-option counts for Follow-up Management. Unlike /records/filter-options
 * (whole dataset, primary follow-up only), these count the follow-ups in the current
 * tab with every other active filter applied, so a count equals the rows shown when
 * that value is ticked. A facet ignores its own selection, so the other values stay
 * pickable. Blank values come back under EMPTY_TOKEN.
 */
const FACETS = {
  criticality: Prisma.sql`r.criticality`,
  supportGroup: Prisma.sql`r.support_group`,
  pic: Prisma.sql`r.pic`,
  serverLocation: Prisma.sql`r.server_location`,
  environment: Prisma.sql`r.environment`,
  systemEnvironment: Prisma.sql`r.system_environment`,
  networkType: Prisma.sql`r.network_type`,
  eosYear: Prisma.sql`r.eos_year`,
  kategoriNotaTahun: Prisma.sql`r.kategori_nota_tahun`,
  eosNearStatus: Prisma.sql`r.eos_near_status`,
  escalationTrigger: Prisma.sql`act.escalation_trigger`,
  osName: Prisma.sql`od.os_name`,
  osVersion: Prisma.sql`od.os_version`,
  osNormalized: Prisma.sql`od.os_normalized`,
  eosAction: Prisma.sql`od.eos_action`,
  dbTechnology: Prisma.sql`dd.db_technology`,
  dbVersion: Prisma.sql`dd.db_version`,
  hardwareVendor: Prisma.sql`r.hardware_vendor`,
  hardwareModel: Prisma.sql`r.hardware_model`,
} as const;

type Opt = { value: string; label: string; count: number };

actionsRouter.get('/filter-options', view, async (req, res) => {
  const today = todayUtc();
  const { view: v, responsible } = parse(listSchema, req.query);
  const filters = parse(filterSchema, req.query);
  const scope = scopeConditions(v, responsible, today);
  const whereWithout = (key: keyof RecordFilters) => {
    const { base, actionLevel } = actionWhereFor({ ...filters, [key]: [] }, today);
    return combine(base, [...actionLevel, ...scope]);
  };
  const toOpts = (rows: { v: unknown; label?: unknown; n: bigint }[]): Opt[] =>
    rows.map((r) => {
      const blank = r.v === null || r.v === '';
      return { value: blank ? EMPTY_TOKEN : String(r.v), label: blank ? '(blank)' : String(r.label ?? r.v), count: Number(r.n) };
    });

  const [application, ...rest] = await Promise.all([
    prisma.$queryRaw<{ v: unknown; label: unknown; n: bigint }[]>`
      SELECT r.application_id AS v, app.name AS label, COUNT(*) AS n ${ACTION_FROM} ${whereWithout('application')}
      GROUP BY r.application_id, app.name ORDER BY app.name`,
    ...Object.entries(FACETS).map(
      ([key, column]) => prisma.$queryRaw<{ v: unknown; n: bigint }[]>`
        SELECT ${column} AS v, COUNT(*) AS n ${ACTION_FROM} ${whereWithout(key as keyof RecordFilters)}
        GROUP BY v ORDER BY v IS NULL, v`,
    ),
  ]);
  const out: Record<string, Opt[]> = { application: toOpts(application) };
  Object.keys(FACETS).forEach((key, i) => (out[key] = toOpts(rest[i])));
  res.json(out);
});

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
