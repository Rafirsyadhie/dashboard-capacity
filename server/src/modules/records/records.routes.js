import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { canSeeRecommendations, currentUser, requirePermission, withoutKeys } from '../../auth/middleware.js';
import { PERMISSIONS } from '../../auth/permissions.js';
import { FIELDS, fieldsForCategory, labelFor, sourceHeaderFor } from '../../domain/fields.js';
import { getValueMaps } from '../../domain/mappings.js';
import { computeRecommendation } from '../../domain/recommendation/engine.js';
import { assessRisk } from '../../domain/recommendation/risk.js';
import { buildRecommendationInput, loadRecommendationConfig, recordForRecommendationInclude } from '../../domain/recommendation/service.js';
import { afterRecordsChanged } from '../../domain/records/changes.js';
import { createRecord, FULL_RECORD_INCLUDE, updateRecord, WriterCache } from '../../domain/records/writer.js';
import { auditContext, stringifyValue, writeAudit } from '../../lib/audit.js';
import { bulkIdsSchema, runBulkDelete } from '../../lib/bulk-delete.js';
import { cached, invalidateCache } from '../../lib/cache.js';
import { byNumber, facetOptions, filterKey } from '../../lib/facets.js';
import { parseDateCell, quarterLabelOf, todayUtc, toIsoDate } from '../../lib/dates.js';
import { badRequest, notFound, parse } from '../../lib/http.js';
import { normalizeIpv4 } from '../../lib/ip.js';
import { NOTE_IMAGES_INCLUDE, NOTE_TX, noteAuditChanges, noteImagesJson, noteImageUpload, readNote, sendNoteImage, withImagesSuffix } from '../../lib/note-images.js';
import { prisma } from '../../lib/prisma.js';
import { clean, cleanMultiline } from '../../lib/text.js';
import { resolveLayout, SHEET_LAYOUT } from '../../domain/sheet-layout.js';
import { hwModelKey, listedHwModelKeys } from '../../domain/hardware-models.js';
import { buildWhere, filterSchema, RECORD_STATES, RECORD_TABS, stateConditionSql, tabConditionSql, FROM_SQL, listQuerySchema, mapListRow, orderBySql, selectListSql, displayStatusSql, eosDueSql } from './query.js';

export const recordsRouter = Router();

const view = requirePermission(PERMISSIONS.RECORDS_VIEW);
const edit = requirePermission(PERMISSIONS.RECORDS_EDIT);

/** Follow-up history rows the record page shows: Progress was taken out of the screens on 2026-11-30. */
const SHOWN_HISTORY = { OR: [{ fieldName: null }, { fieldName: { not: 'progressPercent' } }] };

/**
 * A record field's name as the team's sheet calls it (e.g. "Fullname", "EOS OS Date"), or null
 * for a value the app derives (e.g. OS Normalized from OS + OS Version), which would only repeat
 * the column that was edited.
 */
function recordFieldLabel(category, key) {
  const sheetKey = key === 'ipAddress' ? 'ipDisplay' : key;
  return SHEET_LAYOUT[category].find((c) => c.field === sheetKey)?.header ?? null;
}

// ---------------------------------------------------------------------------
// List with server-side filtering, sorting and pagination
// ---------------------------------------------------------------------------
/** Recommendation fields of a list row, left out for users without recommendations.view. */
const LIST_ADVICE_KEYS = ['recommendedAction', 'nextStep', 'suggestedStartDate', 'recommendedTargetDate', 'reasons'];

recordsRouter.get('/', view, async (req, res) => {
  const filters = parse(filterSchema, req.query);
  const { page, pageSize, sort, dir } = parse(listQuerySchema, req.query);
  const today = todayUtc();
  const where = buildWhere(filters, today);
  const [rows, countRows] = await Promise.all([
    prisma.$queryRaw`${selectListSql(today)} ${FROM_SQL} ${where} ${orderBySql(sort, dir, today)} LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    prisma.$queryRaw`SELECT COUNT(*) AS n ${FROM_SQL} ${where}`,
  ]);
  const items = rows.map(mapListRow);
  const shown = canSeeRecommendations(req) ? items : items.map((r) => withoutKeys(r, LIST_ADVICE_KEYS));
  res.json({ items: shown, total: Number(countRows[0]?.n ?? 0), page, pageSize, sort, dir: dir ?? null });
});

/**
 * Counts for the tabs of the EOS monitoring pages and their summary cards. The tab counts use every
 * filter except the tab. The cards cross-filter (2026-12-11): each follows every choice except its
 * own, so the Action status card (`states`, each record once) leaves out the tab and the Action status
 * filter, Priority leaves out Priority and EOS due leaves out EOS due. The Target date missed tab
 * also counts records whose EOS is overdue.
 */
recordsRouter.get('/summary', view, async (req, res) => {
  const filters = parse(filterSchema, req.query);
  const today = todayUtc();
  const where = buildWhere({ ...filters, tab: undefined }, today);
  const parts = RECORD_TABS.filter((t) => t !== 'all').map((t) => Prisma.sql`COUNT(*) FILTER (WHERE ${tabConditionSql(t, today)}) AS ${Prisma.raw(`"${t}"`)}`);
  const stateParts = RECORD_STATES.map((s) => Prisma.sql`COUNT(*) FILTER (WHERE ${stateConditionSql(s, today)}) AS ${Prisma.raw(`"${s}"`)}`);
  const [rows, states, priorities, due] = await Promise.all([
    prisma.$queryRaw`SELECT COUNT(*) AS total, ${Prisma.join(parts)} ${FROM_SQL} ${where}`,
    prisma.$queryRaw`SELECT ${Prisma.join(stateParts)} ${FROM_SQL} ${buildWhere({ ...filters, tab: undefined, actionStatus: [] }, today)}`,
    prisma.$queryRaw`SELECT rec.priority AS p, COUNT(*) AS n ${FROM_SQL} ${buildWhere({ ...filters, priority: [] }, today)} GROUP BY p`,
    prisma.$queryRaw`SELECT ${eosDueSql(today)} AS d, COUNT(*) AS n ${FROM_SQL} ${buildWhere({ ...filters, eosDue: [] }, today)} GROUP BY d`,
  ]);
  res.json({
    ...Object.fromEntries(Object.entries(rows[0] ?? {}).map(([k, v]) => [k, Number(v ?? 0)])),
    states: Object.fromEntries(RECORD_STATES.map((s) => [s, Number(states[0]?.[s] ?? 0)])),
    byPriority: Object.fromEntries(priorities.filter((r) => r.p).map((r) => [r.p, Number(r.n)])),
    byEosDue: Object.fromEntries(due.map((r) => [r.d, Number(r.n)])),
  });
});

/** Value filters of the EOS pages: filter key -> SQL column (application has its own query). */
const OPTION_COLUMNS = {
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
  escalationTrigger: Prisma.sql`pa.escalation_trigger`,
};
const OS_OPTION_COLUMNS = { osName: Prisma.sql`od.os_name`, osVersion: Prisma.sql`od.os_version`, osNormalized: Prisma.sql`od.os_normalized`, eosAction: Prisma.sql`od.eos_action` };
const DB_OPTION_COLUMNS = { dbTechnology: Prisma.sql`dd.db_technology`, dbVersion: Prisma.sql`dd.db_version` };
const HW_OPTION_COLUMNS = { hardwareVendor: Prisma.sql`r.hardware_vendor`, hardwareModel: Prisma.sql`r.hardware_model` };

/**
 * Filter options (2026-12-09: they follow the other filters). Each list holds the values of the
 * records matching every other active filter of the page (not the tab), with their counts.
 */
recordsRouter.get('/filter-options', view, async (req, res) => {
  const { tab: _tab, ...f } = parse(filterSchema, req.query);
  const data = await cached(`filters:${filterKey(f)}`, 60_000, async () => {
    const today = todayUtc();
    /** WHERE of every active filter except `key` itself. */
    const others = (key) => buildWhere({ ...f, [key]: [] }, today);
    const any = f.category.length === 0;
    const columns = {
      ...OPTION_COLUMNS,
      ...(any || f.category.includes('OS') ? OS_OPTION_COLUMNS : {}),
      ...(any || f.category.includes('DB') ? DB_OPTION_COLUMNS : {}),
      ...(any || f.category.some((c) => c !== 'DB') ? HW_OPTION_COLUMNS : {}),
    };
    const out = {};
    await Promise.all([
      ...Object.entries(columns).map(async ([key, column]) => {
        const rows = await prisma.$queryRaw`SELECT ${column} AS v, COUNT(*) AS n ${FROM_SQL} ${others(key)} GROUP BY v ORDER BY v NULLS LAST`;
        out[key] = facetOptions(rows, f[key]);
      }),
      (async () => {
        const rows = await prisma.$queryRaw`
          SELECT app.id AS v, app.name AS label, COUNT(*) AS n ${FROM_SQL} ${others('application')} GROUP BY app.id, app.name ORDER BY app.name`;
        const missing = f.application.filter((id) => !rows.some((r) => Number(r.v) === id));
        const names = missing.length ? await prisma.application.findMany({ where: { id: { in: missing } }, select: { id: true, name: true } }) : [];
        out.application = facetOptions(rows, f.application, (v) => names.find((a) => String(a.id) === v)?.name ?? v);
      })(),
    ]);
    byNumber(out.eosYear);
    return out;
  });
  res.json(data);
});

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------
const idParam = z.object({ id: z.coerce.number().int().positive() });

function fieldMeta(category) {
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
  const category = ['OS', 'DB', 'HW'].find((c) => c === req.query.category);
  if (!category) throw badRequest('category must be OS, DB or HW');
  const columns = resolveLayout(category);
  const ordered = category === 'OS' ? [...columns.filter((c) => c.field === 'ipDisplay'), ...columns.filter((c) => c.field !== 'ipDisplay')] : columns;
  res.json({ category, columns: ordered });
});

/** Field catalog for a category (used by the record form and the import mapper). */
recordsRouter.get('/fields', view, (req, res) => {
  const category = ['OS', 'DB', 'HW'].find((c) => c === req.query.category);
  if (!category) throw badRequest('category must be OS, DB or HW');
  res.json(fieldMeta(category));
});

recordsRouter.get('/:id', view, async (req, res) => {
  const { id } = parse(idParam, req.params);
  res.json(await loadRecordDetail(id, canSeeRecommendations(req)));
});

/**
 * Everything the record detail page shows; also the content of the record's own report
 * (2026-12-01). `seeAdvice`: the user has recommendations.view.
 */
export async function loadRecordDetail(id, seeAdvice) {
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
      sourceValues: { orderBy: { columnIndex: 'asc' } },
      notes: { orderBy: { createdAt: 'desc' }, include: { author: { select: { fullName: true, username: true } }, ...NOTE_IMAGES_INCLUDE } },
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

  const displayRows = await prisma.$queryRaw`SELECT ${displayStatusSql(today)} AS s ${FROM_SQL} WHERE r.id = ${id}`;
  // EOS Hardware: the model's page on Hardware model EOS, when the model is listed there.
  const modelKey = record.category === 'HW' ? hwModelKey(record.hardwareModel) : null;
  const hwModelPageKey = modelKey && (await listedHwModelKeys(prisma)).has(modelKey) ? modelKey : null;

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
    hwModelKey: hwModelPageKey,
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
    sourceValues: record.sourceValues,
    notes: record.notes.map((n) => ({ id: n.id, body: n.body, createdAt: n.createdAt, author: n.author?.fullName ?? 'System', priority: n.priority, status: n.status, images: noteImagesJson(n.images, `/records/${record.id}/note-images`) })),
    history: [
      ...history.map((h) => ({
        id: h.id, changeSetId: h.changeSetId, changeType: h.changeType, fieldName: h.fieldName, fieldLabel: null, oldValue: h.oldValue, newValue: h.newValue,
        note: h.note, importBatchId: h.importBatchId, changedAt: h.changedAt, changedBy: h.changedBy?.fullName ?? 'System',
        actionId: h.action.id, actionTitle: h.action.isPrimary ? 'EOS follow-up' : h.action.title, actionDeleted: h.action.deletedAt !== null,
      })),
      ...recordEdits.flatMap((log) =>
        log.changes.flatMap((c) => {
          const fieldLabel = recordFieldLabel(record.category, c.fieldName);
          if (!fieldLabel) return [];
          return [{
            // Negative ids keep these apart from follow-up history ids in the list keys.
            id: -c.id, changeSetId: `record-${log.id}`, changeType: 'RECORD_EDITED', fieldName: c.fieldName, fieldLabel: fieldLabel, oldValue: c.oldValue, newValue: c.newValue,
            note: null, importBatchId: null, changedAt: log.createdAt, changedBy: log.user?.fullName ?? log.username ?? 'System',
            actionId: null, actionTitle: null, actionDeleted: false,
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
const EDITABLE_STORES = new Set(['asset', 'application', 'record', 'os', 'db']);

/** Convert user-submitted values into a RecordInput, validating each against the catalog. */
function toRecordInput(category, raw, origin) {
  const values = {};
  const raws = {};
  const errors = [];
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
    values.ipAddressNormalized = normalizeIpv4(values.ipAddress).normalized;
  }
  if (errors.length) throw badRequest('Validation failed', errors);
  return { category, values, raws, provenance: { origin } };
}

/**
 * Identifier columns are all required (decided 2026-11-30): every one the category's sheet
 * shows — OS: Fullname, IP Address, Serial Number; HW: IP Address, Serial Number; DB: IP Address.
 */
const IDENTIFIER_FIELDS = ['assetName', 'ipAddress', 'serialNumber'];
function requiredIdentifiers(category) {
  return SHEET_LAYOUT[category]
    .map((c) => ({ key: c.field === 'ipDisplay' ? 'ipAddress' : c.field, header: c.header }))
    .filter((c) => IDENTIFIER_FIELDS.includes(c.key));
}
function assertIdentifiers(category, valueOf) {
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
  const stored = { assetName: existing.asset.assetName, ipAddress: existing.asset.ipAddress, serialNumber: existing.serialNumber };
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
 * history, notes, recommendation, original cells). The audit entry keeps every
 * field value, so nothing is lost without a trace. An asset left without records is removed too.
 */
const DELETE_INCLUDE = { asset: true, application: true, osDetail: true, dbDetail: true, actions: { where: { deletedAt: null }, orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }] } };

/** Deletes one record (loaded with DELETE_INCLUDE) inside a transaction; used by the single and the bulk delete. */
async function deleteRecordTx(tx, existing, ctx, suffix = '') {
  const id = existing.id;
  const primary = existing.actions.find((a) => a.isPrimary);
  const sources = {
    asset: existing.asset,
    application: existing.application ? { name: existing.application.name } : null,
    record: existing,
    os: existing.osDetail,
    db: existing.dbDetail,
    action: primary,
  };
  const changes = fieldsForCategory(existing.category)
    .map((f) => ({ field: f.key, oldValue: stringifyValue(sources[f.store]?.[f.store === 'application' ? 'name' : f.column]), newValue: null }))
    .filter((c) => c.oldValue !== null);
  const label = existing.asset.assetName ?? existing.asset.ipAddressNormalized ?? existing.asset.ipAddress ?? existing.serialNumber ?? `#${id}`;
  const extra = existing.actions.length - (primary ? 1 : 0);

  await tx.eosRecord.delete({ where: { id } });
  if ((await tx.eosRecord.count({ where: { assetId: existing.assetId } })) === 0) await tx.infrastructureAsset.delete({ where: { id: existing.assetId } });
  await writeAudit(tx, ctx, {
    action: 'RECORD_DELETE',
    entityType: 'eos_record',
    entityId: id,
    summary: `Deleted ${existing.category} record "${label}"${extra > 0 ? ` with ${extra} additional follow-up action(s)` : ''}${suffix}`.slice(0, 500),
    changes,
  });
}

recordsRouter.delete('/:id', edit, async (req, res) => {
  const { id } = parse(idParam, req.params);
  const existing = await prisma.eosRecord.findUnique({ where: { id }, include: DELETE_INCLUDE });
  if (!existing) throw notFound('EOS record not found');
  await prisma.$transaction((tx) => deleteRecordTx(tx, existing, auditContext(req)));
  invalidateCache();
  res.status(204).end();
});

/** Deletes the records ticked in an EOS table (2026-12-09), after a database backup. */
recordsRouter.post('/bulk-delete', edit, async (req, res) => {
  const { ids } = parse(bulkIdsSchema, req.body);
  const rows = await prisma.eosRecord.findMany({ where: { id: { in: ids } }, include: DELETE_INCLUDE, orderBy: { id: 'asc' } });
  if (!rows.length) throw notFound('None of the selected records exist any more.');
  const ctx = auditContext(req);
  const backupFile = await runBulkDelete(rows, (tx, row, suffix) => deleteRecordTx(tx, row, ctx, suffix));
  invalidateCache();
  res.json({ deleted: rows.length, backupFile });
});

// A team note can carry images (2026-12-14): sent as multipart (text "body", files "images").
recordsRouter.post('/:id/notes', edit, noteImageUpload, async (req, res) => {
  const user = currentUser(req);
  const { id } = parse(idParam, req.params);
  const { body, images } = readNote(req.body, req.files);
  const record = await prisma.eosRecord.findUnique({ where: { id }, include: recordForRecommendationInclude });
  if (!record) throw notFound('EOS record not found');
  // The note keeps the priority and follow-up status shown on the page right now (2026-11-27).
  const today = todayUtc();
  const [maps, config, displayRows] = await Promise.all([
    getValueMaps(),
    loadRecommendationConfig(),
    prisma.$queryRaw`SELECT ${displayStatusSql(today)} AS s ${FROM_SQL} WHERE r.id = ${id}`,
  ]);
  const { priority } = computeRecommendation(buildRecommendationInput(record, maps), config, today);
  const note = await prisma.$transaction(async (tx) => {
    const created = await tx.eosRecordNote.create({ data: { eosRecordId: id, authorId: user.id, body, priority, status: displayRows[0]?.s ?? null } });
    if (images.length) await tx.eosRecordNoteImage.createMany({ data: images.map((i) => ({ ...i, noteId: created.id })) });
    await writeAudit(tx, auditContext(req), { action: 'NOTE_ADD', entityType: 'eos_record', entityId: id, summary: `Added a note to record #${id}${withImagesSuffix(images)}`, changes: noteAuditChanges(body, images) });
    return created;
  }, NOTE_TX);
  res.status(201).json({ id: note.id });
});

/** One image of a team note on this record (2026-12-14), for anyone who can open the record. */
const noteImageParams = z.object({ id: z.coerce.number().int().positive(), imageId: z.coerce.number().int().positive() });

recordsRouter.get('/:id/note-images/:imageId', view, async (req, res) => {
  const { id, imageId } = parse(noteImageParams, req.params);
  const image = await prisma.eosRecordNoteImage.findFirst({ where: { id: imageId, note: { eosRecordId: id } } });
  if (!image) throw notFound('Image not found');
  sendNoteImage(res, image);
});
