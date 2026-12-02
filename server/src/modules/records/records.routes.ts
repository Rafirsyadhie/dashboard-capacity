import { Prisma, type EosCategory } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { canSeeRecommendations, currentUser, requirePermission, withoutKeys } from '../../auth/middleware';
import { PERMISSIONS } from '../../auth/permissions';
import { FIELDS, fieldsForCategory, labelFor, sourceHeaderFor, type FieldDef } from '../../domain/fields';
import { getValueMaps } from '../../domain/mappings';
import { computeRecommendation } from '../../domain/recommendation/engine';
import { assessRisk } from '../../domain/recommendation/risk';
import { buildRecommendationInput, loadRecommendationConfig, recordForRecommendationInclude } from '../../domain/recommendation/service';
import { afterRecordsChanged } from '../../domain/records/changes';
import { createRecord, FULL_RECORD_INCLUDE, updateRecord, WriterCache, type RecordInput } from '../../domain/records/writer';
import { auditContext, stringifyValue, writeAudit } from '../../lib/audit';
import { cached, invalidateCache } from '../../lib/cache';
import { parseDateCell, quarterLabelOf, todayUtc, toIsoDate } from '../../lib/dates';
import { badRequest, notFound, parse } from '../../lib/http';
import { normalizeIpv4 } from '../../lib/ip';
import { prisma } from '../../lib/prisma';
import { clean, cleanMultiline } from '../../lib/text';
import { resolveLayout, SHEET_LAYOUT } from '../../domain/sheet-layout';
import { hwModelKey } from '../../domain/hardware-models';
import { attachSnapshots, buildWhere, filterSchema, RECORD_TABS, tabConditionSql, FROM_SQL, listQuerySchema, mapListRow, orderBySql, selectListSql, displayStatusSql, snapshotHeaders } from './query';

export const recordsRouter = Router();

const view = requirePermission(PERMISSIONS.RECORDS_VIEW);
const edit = requirePermission(PERMISSIONS.RECORDS_EDIT);

/** Follow-up history rows the record page shows: Progress was taken out of the screens on 2026-11-30. */
const SHOWN_HISTORY: Prisma.EosActionHistoryWhereInput = { OR: [{ fieldName: null }, { fieldName: { not: 'progressPercent' } }] };

/**
 * A record field's name as the team's sheet calls it (e.g. "Fullname", "EOS OS Date"), or null
 * for a value the app derives (e.g. OS Normalized from OS + OS Version), which would only repeat
 * the column that was edited.
 */
function recordFieldLabel(category: EosCategory, key: string): string | null {
  const sheetKey = key === 'ipAddress' ? 'ipDisplay' : key;
  return SHEET_LAYOUT[category].find((c) => c.field === sheetKey)?.header ?? null;
}

// ---------------------------------------------------------------------------
// List with server-side filtering, sorting and pagination
// ---------------------------------------------------------------------------
/** Recommendation fields of a list row, left out for users without recommendations.view. */
const LIST_ADVICE_KEYS = ['recommendedAction', 'nextStep', 'suggestedStartDate', 'recommendedTargetDate', 'reasons'] as const;

recordsRouter.get('/', view, async (req, res) => {
  const filters = parse(filterSchema, req.query);
  const { page, pageSize, sort, dir } = parse(listQuerySchema, req.query);
  const today = todayUtc();
  const where = buildWhere(filters, today);
  const [rows, countRows] = await Promise.all([
    prisma.$queryRaw<Record<string, unknown>[]>`${selectListSql(today)} ${FROM_SQL} ${where} ${orderBySql(sort, dir, today)} LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n ${FROM_SQL} ${where}`,
  ]);
  const items = rows.map(mapListRow);
  await attachSnapshots(items);
  const shown = canSeeRecommendations(req) ? items : items.map((r) => withoutKeys(r, LIST_ADVICE_KEYS));
  res.json({ items: shown, total: Number(countRows[0]?.n ?? 0), page, pageSize, sort, dir: dir ?? null });
});

/**
 * Counts for the tabs of the EOS monitoring pages and their summary charts (priority, EOS year),
 * with every filter except the tab itself.
 */
recordsRouter.get('/summary', view, async (req, res) => {
  const filters = { ...parse(filterSchema, req.query), tab: undefined };
  const today = todayUtc();
  const where = buildWhere(filters, today);
  const parts = RECORD_TABS.filter((t) => t !== 'all').map((t) => Prisma.sql`COUNT(*) FILTER (WHERE ${tabConditionSql(t, today)}) AS ${Prisma.raw(`"${t}"`)}`);
  const [rows, priorities, years] = await Promise.all([
    prisma.$queryRaw<Record<string, bigint | null>[]>`SELECT COUNT(*) AS total, ${Prisma.join(parts)} ${FROM_SQL} ${where}`,
    prisma.$queryRaw<{ p: string | null; n: bigint }[]>`SELECT rec.priority AS p, COUNT(*) AS n ${FROM_SQL} ${where} GROUP BY p`,
    prisma.$queryRaw<{ y: number | null; n: bigint }[]>`SELECT r.eos_year AS y, COUNT(*) AS n ${FROM_SQL} ${where} GROUP BY y ORDER BY y NULLS LAST`,
  ]);
  res.json({
    ...Object.fromEntries(Object.entries(rows[0] ?? {}).map(([k, v]) => [k, Number(v ?? 0)])),
    byPriority: Object.fromEntries(priorities.filter((r) => r.p).map((r) => [r.p, Number(r.n)])),
    byEosYear: years.map((r) => ({ year: r.y === null ? null : Number(r.y), count: Number(r.n) })),
  });
});

// ---------------------------------------------------------------------------
// Dynamic filter options (values come from the data, never hard-coded)
// ---------------------------------------------------------------------------
type Opt = { value: string; label: string; count: number };

async function distinct(category: EosCategory | null, column: Prisma.Sql, join: Prisma.Sql = Prisma.empty): Promise<Opt[]> {
  const where = category ? Prisma.sql`WHERE r.category::text = ${category}` : Prisma.empty;
  const rows = await prisma.$queryRaw<{ v: unknown; n: bigint }[]>`
    SELECT ${column} AS v, COUNT(*) AS n FROM eos_records r ${join} ${where} GROUP BY v ORDER BY v NULLS LAST`;
  return rows
    .filter((r) => r.v !== null && r.v !== '')
    .map((r) => ({ value: String(r.v), label: String(r.v), count: Number(r.n) }));
}

recordsRouter.get('/filter-options', view, async (req, res) => {
  const category = (['OS', 'DB', 'HW'] as const).find((c) => c === req.query.category) ?? null;
  const data = await cached(`filters:${category ?? 'ALL'}`, 60_000, async () => {
    const apps = await prisma.$queryRaw<{ id: number; name: string; n: bigint }[]>`
      SELECT app.id, app.name, COUNT(*) AS n FROM eos_records r JOIN applications app ON app.id = r.application_id
      ${category ? Prisma.sql`WHERE r.category::text = ${category}` : Prisma.empty} GROUP BY app.id, app.name ORDER BY app.name`;
    const paJoin = Prisma.sql`LEFT JOIN eos_actions pa ON pa.eos_record_id = r.id AND pa.is_primary`;
    const odJoin = Prisma.sql`LEFT JOIN os_details od ON od.eos_record_id = r.id`;
    const ddJoin = Prisma.sql`LEFT JOIN database_details dd ON dd.eos_record_id = r.id`;
    const [criticality, supportGroup, pic, serverLocation, environment, systemEnvironment, networkType, eosYear, kategoriNotaTahun, eosNearStatus, escalationTrigger] =
      await Promise.all([
        distinct(category, Prisma.sql`r.criticality`),
        distinct(category, Prisma.sql`r.support_group`),
        distinct(category, Prisma.sql`r.pic`),
        distinct(category, Prisma.sql`r.server_location`),
        distinct(category, Prisma.sql`r.environment`),
        distinct(category, Prisma.sql`r.system_environment`),
        distinct(category, Prisma.sql`r.network_type`),
        distinct(category, Prisma.sql`r.eos_year`),
        distinct(category, Prisma.sql`r.kategori_nota_tahun`),
        distinct(category, Prisma.sql`r.eos_near_status`),
        distinct(category, Prisma.sql`pa.escalation_trigger`, paJoin),
      ]);
    const extra: Record<string, Opt[]> = {};
    if (!category || category === 'OS') {
      [extra.osName, extra.osVersion, extra.osNormalized, extra.eosAction] = await Promise.all([
        distinct(category, Prisma.sql`od.os_name`, odJoin),
        distinct(category, Prisma.sql`od.os_version`, odJoin),
        distinct(category, Prisma.sql`od.os_normalized`, odJoin),
        distinct(category, Prisma.sql`od.eos_action`, odJoin),
      ]);
    }
    if (!category || category === 'DB') {
      [extra.dbTechnology, extra.dbVersion] = await Promise.all([
        distinct(category, Prisma.sql`dd.db_technology`, ddJoin),
        distinct(category, Prisma.sql`dd.db_version`, ddJoin),
      ]);
    }
    if (!category || category !== 'DB') {
      [extra.hardwareVendor, extra.hardwareModel] = await Promise.all([
        distinct(category, Prisma.sql`r.hardware_vendor`),
        distinct(category, Prisma.sql`r.hardware_model`),
      ]);
    }
    return {
      application: apps.map((a) => ({ value: String(a.id), label: a.name, count: Number(a.n) })),
      criticality, supportGroup, pic, serverLocation, environment, systemEnvironment, networkType,
      eosYear: eosYear.sort((x, y) => Number(x.value) - Number(y.value)),
      kategoriNotaTahun, eosNearStatus, escalationTrigger,
      ...extra,
    };
  });
  res.json(data);
});

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------
const idParam = z.object({ id: z.coerce.number().int().positive() });

function fieldMeta(category: EosCategory) {
  return fieldsForCategory(category).filter((f) => !f.importOnly).map((f) => ({
    key: f.key, label: labelFor(f, category), sourceHeader: sourceHeaderFor(f, category), group: f.group, type: f.type, store: f.store,
    description: f.description ?? null, maxLength: f.maxLength ?? null,
  }));
}

/**
 * Workbook column layout of a category's sheet (monitoring table columns). On EOS OS the
 * table shows IP Address first (decided 2026-12-01); exports and templates keep the workbook order.
 */
recordsRouter.get('/layout', view, async (req, res) => {
  const category = (['OS', 'DB', 'HW'] as const).find((c) => c === req.query.category);
  if (!category) throw badRequest('category must be OS, DB or HW');
  const columns = resolveLayout(category, await snapshotHeaders(category));
  const ordered = category === 'OS' ? [...columns.filter((c) => c.field === 'ipDisplay'), ...columns.filter((c) => c.field !== 'ipDisplay')] : columns;
  res.json({ category, columns: ordered });
});

/** Field catalog for a category (used by the record form and the import mapper). */
recordsRouter.get('/fields', view, (req, res) => {
  const category = (['OS', 'DB', 'HW'] as const).find((c) => c === req.query.category);
  if (!category) throw badRequest('category must be OS, DB or HW');
  res.json(fieldMeta(category));
});

recordsRouter.get('/:id', view, async (req, res) => {
  const { id } = parse(idParam, req.params);
  res.json(await loadRecordDetail(id, canSeeRecommendations(req)));
});

export type RecordDetail = Awaited<ReturnType<typeof loadRecordDetail>>;

/**
 * Everything the record detail page shows; also the content of the record's own report
 * (2026-12-01). `seeAdvice`: the user has recommendations.view.
 */
export async function loadRecordDetail(id: number, seeAdvice: boolean) {
  const record = await prisma.eosRecord.findUnique({
    where: { id },
    include: {
      asset: true,
      application: true,
      osDetail: true,
      dbDetail: true,
      actions: {
        where: { deletedAt: null },
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
        include: { updatedBy: { select: { fullName: true, username: true } }, _count: { select: { history: { where: SHOWN_HISTORY } } } },
      },
      statusSnapshots: { orderBy: { snapshotDate: 'desc' } },
      sourceValues: { orderBy: { columnIndex: 'asc' } },
      notes: { orderBy: { createdAt: 'desc' }, include: { author: { select: { fullName: true, username: true } } } },
      createdBy: { select: { fullName: true } },
      updatedBy: { select: { fullName: true } },
      importBatch: { select: { id: true, fileName: true, createdAt: true } },
      lastImportBatch: { select: { id: true, fileName: true, createdAt: true } },
      recommendation: true,
    },
  });
  if (!record) throw notFound('EOS record not found');

  const [maps, config] = await Promise.all([getValueMaps(), loadRecommendationConfig()]);
  const primary = record.actions.filter((a) => a.isPrimary).slice(0, 1);
  const recInput = buildRecommendationInput({ ...record, actions: primary }, maps);
  const today = todayUtc();
  const live = computeRecommendation(recInput, config, today);
  const risk = assessRisk(recInput, live);
  // Without recommendations.view only the classification is sent, not the advice (2026-11-30).
  const { nextStep, reasons, suggestedStartDate, recommendedTargetDate, ...classification } = live;

  const [history, recordEdits] = await Promise.all([
    prisma.eosActionHistory.findMany({
      where: { action: { eosRecordId: id }, ...SHOWN_HISTORY },
      orderBy: [{ changedAt: 'desc' }, { id: 'desc' }],
      take: 100,
      include: { changedBy: { select: { fullName: true, username: true } }, action: { select: { id: true, title: true, isPrimary: true, deletedAt: true } } },
    }),
    // Edits of the record itself (Edit record) come from the audit log, so Monitoring history
    // shows every change to the record and its follow-up in one place (added 2026-11-30).
    prisma.auditLog.findMany({
      where: { entityType: 'eos_record', entityId: String(id), action: 'RECORD_UPDATE' },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 50,
      include: { changes: { orderBy: { id: 'asc' } }, user: { select: { fullName: true } } },
    }),
  ]);

  // Related records: same asset (exact identity match) and, separately, same normalised IP.
  const related = await prisma.eosRecord.findMany({
    where: {
      id: { not: id },
      OR: [
        { assetId: record.assetId },
        ...(record.asset.ipAddressNormalized ? [{ asset: { ipAddressNormalized: record.asset.ipAddressNormalized } }] : []),
      ],
    },
    take: 20,
    include: { asset: true, osDetail: true, dbDetail: true, recommendation: { select: { priority: true } } },
  });

  const displayRows = await prisma.$queryRaw<{ s: string }[]>`SELECT ${displayStatusSql(today)} AS s ${FROM_SQL} WHERE r.id = ${id}`;
  // EOS Hardware: the model reference entry that determines the EOS date (decided 2026-11-26).
  const modelKey = record.category === 'HW' ? hwModelKey(record.hardwareModel) : null;
  const hwModelRef = modelKey ? await prisma.hardwareModelEos.findUnique({ where: { modelKey }, select: { id: true, vendor: true, model: true, eosDate: true } }) : null;

  return {
    id: record.id,
    category: record.category,
    asset: record.asset,
    application: record.application,
    record: {
      criticality: record.criticality,
      supportGroup: record.supportGroup,
      pic: record.pic,
      serialNumber: record.serialNumber,
      systemEnvironment: record.systemEnvironment,
      environment: record.environment,
      hardwareVendor: record.hardwareVendor,
      hardwareModel: record.hardwareModel,
      serverLocation: record.serverLocation,
      networkType: record.networkType,
      eosDate: toIsoDate(record.eosDate),
      eosDateRaw: record.eosDateRaw,
      eosYear: record.eosYear,
      eosQuarter: record.eosQuarter,
      tahunEos: record.tahunEos,
      kategoriNotaTahun: record.kategoriNotaTahun,
      eosNearStatus: record.eosNearStatus,
    },
    os: record.osDetail
      ? {
          ...record.osDetail,
          eosActionTargetDate: record.osDetail.eosActionTargetDate?.toISOString().replace('T', ' ').slice(0, 16) ?? null,
          // Workbook formulas (decided 2026-11-25): the quarter of EOS OS Date and of the primary Timeline.
          qEoes: quarterLabelOf(record.eosDate),
          qPenyelesaian: quarterLabelOf(primary[0]?.targetDate),
        }
      : null,
    db: record.dbDetail,
    actions: record.actions.map((a) => ({
      ...a,
      targetDate: toIsoDate(a.targetDate),
      historyCount: a._count.history,
      updatedByName: a.updatedBy?.fullName ?? null,
    })),
    displayStatus: displayRows[0]?.s ?? null,
    hwModelRef: hwModelRef ? { ...hwModelRef, eosDate: toIsoDate(hwModelRef.eosDate) } : null,
    recommendation: seeAdvice
      ? {
          ...classification,
          nextStep,
          reasons,
          suggestedStartDate: toIsoDate(suggestedStartDate),
          recommendedTargetDate: toIsoDate(recommendedTargetDate),
          rulesVersion: config.rulesVersion,
          computedAt: record.recommendation?.computedAt ?? null,
          criticalityLevel: recInput.criticalityLevel,
        }
      : { ...classification, criticalityLevel: recInput.criticalityLevel },
    risk,
    snapshots: record.statusSnapshots.map((s) => ({ ...s, snapshotDate: toIsoDate(s.snapshotDate) })),
    sourceValues: record.sourceValues,
    notes: record.notes.map((n) => ({ id: n.id, body: n.body, createdAt: n.createdAt, author: n.author?.fullName ?? 'System', priority: n.priority, status: n.status })),
    history: [
      ...history.map((h) => ({
        id: h.id, changeSetId: h.changeSetId, changeType: h.changeType as string, fieldName: h.fieldName, fieldLabel: null as string | null, oldValue: h.oldValue, newValue: h.newValue,
        note: h.note, importBatchId: h.importBatchId, changedAt: h.changedAt, changedBy: h.changedBy?.fullName ?? 'System',
        actionId: h.action.id as number | null, actionTitle: h.action.isPrimary ? 'EOS follow-up' : h.action.title, actionDeleted: h.action.deletedAt !== null,
      })),
      ...recordEdits.flatMap((log) =>
        log.changes.flatMap((c) => {
          const fieldLabel = recordFieldLabel(record.category, c.fieldName);
          if (!fieldLabel) return [];
          return [{
            // Negative ids keep these apart from follow-up history ids in the list keys.
            id: -c.id, changeSetId: `record-${log.id}`, changeType: 'RECORD_EDITED', fieldName: c.fieldName, fieldLabel: fieldLabel as string | null, oldValue: c.oldValue, newValue: c.newValue,
            note: null, importBatchId: null, changedAt: log.createdAt, changedBy: log.user?.fullName ?? log.username ?? 'System',
            actionId: null as number | null, actionTitle: null as string | null, actionDeleted: false,
          }];
        }),
      ),
    ].sort((a, b) => b.changedAt.getTime() - a.changedAt.getTime() || a.changeSetId.localeCompare(b.changeSetId) || a.id - b.id),
    related: related.map((r) => ({
      id: r.id,
      category: r.category,
      relation: r.assetId === record.assetId ? 'same-asset' : 'same-ip',
      label: r.category === 'OS' ? r.osDetail?.osNormalized : r.category === 'DB' ? r.dbDetail?.dbName : [r.hardwareVendor, r.hardwareModel].filter(Boolean).join(' '),
      assetName: r.asset.assetName,
      ip: r.asset.ipAddressNormalized ?? r.asset.ipAddress,
      eosDate: toIsoDate(r.eosDate),
      priority: r.recommendation?.priority ?? null,
    })),
    provenance: {
      origin: record.origin,
      sourceSheet: record.sourceSheet,
      sourceRowNumber: record.sourceRowNumber,
      importBatch: record.importBatch,
      lastImportBatch: record.lastImportBatch,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      createdBy: record.createdBy?.fullName ?? null,
      updatedBy: record.updatedBy?.fullName ?? null,
    },
    fields: fieldMeta(record.category),
  };
}

// ---------------------------------------------------------------------------
// Create / edit (Capacity Management only — enforced here, not just in the UI)
// ---------------------------------------------------------------------------
const EDITABLE_STORES = new Set<FieldDef['store']>(['asset', 'application', 'record', 'os', 'db']);

/** Convert user-submitted values into a RecordInput, validating each against the catalog. */
function toRecordInput(category: EosCategory, raw: Record<string, unknown>, origin: 'MANUAL'): RecordInput {
  const values: RecordInput['values'] = {};
  const raws: RecordInput['raws'] = {};
  const errors: { path: string; message: string }[] = [];
  for (const [key, value] of Object.entries(raw)) {
    const f = FIELDS.find((x) => x.key === key);
    if (!f || !f.categories.includes(category) || !EDITABLE_STORES.has(f.store)) {
      errors.push({ path: key, message: 'Field cannot be edited here' });
      continue;
    }
    if (value === null || value === '') {
      values[key] = null;
      continue;
    }
    if (typeof value !== 'string') {
      errors.push({ path: key, message: 'Must be text' });
      continue;
    }
    if (f.type === 'date' || f.type === 'datetime') {
      const p = parseDateCell(value, f.type === 'datetime');
      if (p.status !== 'ok') errors.push({ path: key, message: 'Invalid date' });
      else {
        values[key] = p.date;
        raws[key] = value;
      }
      continue;
    }
    const v = f.type === 'longtext' ? cleanMultiline(value, 10_000) : clean(value);
    if (v && f.maxLength && v.length > f.maxLength) errors.push({ path: key, message: `At most ${f.maxLength} characters` });
    values[key] = v;
  }
  if ('ipAddress' in values && !('ipAddressNormalized' in values)) {
    values.ipAddressNormalized = normalizeIpv4(values.ipAddress as string | null).normalized;
  }
  if (errors.length) throw badRequest('Validation failed', errors);
  return { category, values, raws, provenance: { origin } };
}

/**
 * Identifier columns are all required (decided 2026-11-30): every one the category's sheet
 * shows — OS: Fullname, IP Address, Serial Number; HW: IP Address, Serial Number; DB: IP Address.
 */
const IDENTIFIER_FIELDS = ['assetName', 'ipAddress', 'serialNumber'];
function requiredIdentifiers(category: EosCategory): { key: string; header: string }[] {
  return SHEET_LAYOUT[category]
    .map((c) => ({ key: c.field === 'ipDisplay' ? 'ipAddress' : c.field, header: c.header }))
    .filter((c) => IDENTIFIER_FIELDS.includes(c.key));
}
function assertIdentifiers(category: EosCategory, valueOf: (key: string) => unknown) {
  const missing = requiredIdentifiers(category).filter((c) => valueOf(c.key) === null || valueOf(c.key) === undefined || valueOf(c.key) === '');
  if (missing.length) throw badRequest('Validation failed', missing.map((c) => ({ path: c.key, message: `${c.header} is required` })));
}

const createSchema = z.object({ category: z.enum(['OS', 'DB', 'HW']), values: z.record(z.string(), z.unknown()) });

recordsRouter.post('/', edit, async (req, res) => {
  const user = currentUser(req);
  const { category, values } = parse(createSchema, req.body);
  const input = toRecordInput(category, values, 'MANUAL');
  assertIdentifiers(category, (key) => input.values[key]);
  const maps = await getValueMaps();
  const id = await prisma.$transaction(async (tx) => {
    const newId = await createRecord(tx, input, { userId: user.id, maps, cache: new WriterCache() });
    await writeAudit(tx, auditContext(req), {
      action: 'RECORD_CREATE',
      entityType: 'eos_record',
      entityId: newId,
      summary: `Created ${category} record "${input.values.assetName ?? input.values.ipAddress ?? input.values.serialNumber}"`,
      changes: Object.entries(input.values).map(([field, v]) => ({ field, oldValue: null, newValue: v instanceof Date ? toIsoDate(v) : (v ?? null) })),
    });
    return newId;
  });
  await afterRecordsChanged([id]);
  res.status(201).json({ id });
});

const patchSchema = z.object({ values: z.record(z.string(), z.unknown()) });

recordsRouter.patch('/:id', edit, async (req, res) => {
  const user = currentUser(req);
  const { id } = parse(idParam, req.params);
  const { values } = parse(patchSchema, req.body);
  const existing = await prisma.eosRecord.findUnique({ where: { id }, include: FULL_RECORD_INCLUDE });
  if (!existing) throw notFound('EOS record not found');
  const input = toRecordInput(existing.category, values, 'MANUAL');
  const stored: Record<string, unknown> = { assetName: existing.asset.assetName, ipAddress: existing.asset.ipAddress, serialNumber: existing.serialNumber };
  assertIdentifiers(existing.category, (key) => (key in input.values ? input.values[key] : stored[key]));
  const maps = await getValueMaps();
  const diffs = await prisma.$transaction(async (tx) => {
    const d = await updateRecord(tx, existing, input, { userId: user.id, maps, cache: new WriterCache() });
    if (d.length) {
      await writeAudit(tx, auditContext(req), {
        action: 'RECORD_UPDATE',
        entityType: 'eos_record',
        entityId: id,
        summary: `Updated ${existing.category} record #${id} (${d.map((x) => x.field).join(', ')})`,
        changes: d,
      });
    }
    return d;
  });
  if (diffs.length) await afterRecordsChanged([id]);
  res.json({ id, changed: diffs });
});

/**
 * Deletes a record with everything that belongs to it (details, follow-up actions and their
 * history, notes, snapshots, recommendation, original cells). The audit entry keeps every
 * field value, so nothing is lost without a trace. An asset left without records is removed too.
 */
recordsRouter.delete('/:id', edit, async (req, res) => {
  const { id } = parse(idParam, req.params);
  const existing = await prisma.eosRecord.findUnique({
    where: { id },
    include: { asset: true, application: true, osDetail: true, dbDetail: true, actions: { where: { deletedAt: null }, orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }] } },
  });
  if (!existing) throw notFound('EOS record not found');
  const primary = existing.actions.find((a) => a.isPrimary);
  const sources: Record<FieldDef['store'], Record<string, unknown> | null | undefined> = {
    asset: existing.asset,
    application: existing.application ? { name: existing.application.name } : null,
    record: existing as unknown as Record<string, unknown>,
    os: existing.osDetail,
    db: existing.dbDetail,
    action: primary,
  };
  const changes = fieldsForCategory(existing.category)
    .map((f) => ({ field: f.key, oldValue: stringifyValue(sources[f.store]?.[f.store === 'application' ? 'name' : f.column]), newValue: null }))
    .filter((c) => c.oldValue !== null);
  const label = existing.asset.assetName ?? existing.asset.ipAddressNormalized ?? existing.asset.ipAddress ?? existing.serialNumber ?? `#${id}`;
  const extra = existing.actions.length - (primary ? 1 : 0);

  await prisma.$transaction(async (tx) => {
    await tx.eosRecord.delete({ where: { id } });
    if ((await tx.eosRecord.count({ where: { assetId: existing.assetId } })) === 0) await tx.infrastructureAsset.delete({ where: { id: existing.assetId } });
    await writeAudit(tx, auditContext(req), {
      action: 'RECORD_DELETE',
      entityType: 'eos_record',
      entityId: id,
      summary: `Deleted ${existing.category} record "${label}"${extra > 0 ? ` with ${extra} additional follow-up action(s)` : ''}`,
      changes,
    });
  });
  invalidateCache();
  res.status(204).end();
});

const noteSchema = z.object({ body: z.string().trim().min(1).max(4000) });

recordsRouter.post('/:id/notes', edit, async (req, res) => {
  const user = currentUser(req);
  const { id } = parse(idParam, req.params);
  const { body } = parse(noteSchema, req.body);
  const record = await prisma.eosRecord.findUnique({ where: { id }, include: recordForRecommendationInclude });
  if (!record) throw notFound('EOS record not found');
  // The note keeps the priority and follow-up status shown on the page right now (2026-11-27).
  const today = todayUtc();
  const [maps, config, displayRows] = await Promise.all([
    getValueMaps(),
    loadRecommendationConfig(),
    prisma.$queryRaw<{ s: string | null }[]>`SELECT ${displayStatusSql(today)} AS s ${FROM_SQL} WHERE r.id = ${id}`,
  ]);
  const { priority } = computeRecommendation(buildRecommendationInput(record, maps), config, today);
  const note = await prisma.eosRecordNote.create({ data: { eosRecordId: id, authorId: user.id, body, priority, status: displayRows[0]?.s ?? null } });
  await writeAudit(prisma, auditContext(req), { action: 'NOTE_ADD', entityType: 'eos_record', entityId: id, summary: `Added a note to record #${id}`, changes: [{ field: 'note', oldValue: null, newValue: body }] });
  res.status(201).json({ id: note.id });
});
