import path from 'node:path';
import { Prisma } from '@prisma/client';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { currentUser, requirePermission } from '../auth/middleware.js';
import { verifyPassword } from '../auth/password.js';
import { PERMISSIONS, ROLE_CODES, VIEWER_CONFIGURABLE, VIEWER_ROLES } from '../auth/permissions.js';
import { DEFAULT_THRESHOLDS, SETTING_KEYS } from '../domain/defaults.js';
import { FIELD_BY_KEY, labelFor } from '../domain/fields.js';
import { getValueMaps, invalidateValueMaps, mapActionStatus, mapMitigation } from '../domain/mappings.js';
import { DEFAULT_PATCHING_SCORING, loadPatchingScoring, PATCHING_SCORING_KEY, refreshPatchingScoring } from '../domain/patching-scoring.js';
import { FROM_SQL as PATCHING_FROM_SQL, prioritySql as patchingPrioritySql } from './patching/query.js';
import { todayUtc } from '../lib/dates.js';
import { GENERAL_RISKS, MITIGATION_RISKS, RISK_DISCLAIMER } from '../domain/recommendation/risk.js';
import { DEFAULT_POINTS } from '../domain/recommendation/engine.js';
import { loadRecommendationConfig, previewRulesChange, recomputeRecommendations } from '../domain/recommendation/service.js';
import { clearData, DATA_SCOPES, dataCounts, scopeEmpty } from '../domain/data-clear.js';
import { auditContext, writeAudit } from '../lib/audit.js';
import { backupDatabase } from '../lib/backup.js';
import { invalidateCache } from '../lib/cache.js';
import { badRequest, conflict, notFound, parse } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { normKey } from '../lib/text.js';

export const settingsRouter = Router();

const view = requirePermission(PERMISSIONS.RECORDS_VIEW);
const viewRecommendations = requirePermission(PERMISSIONS.RECORDS_VIEW, PERMISSIONS.RECOMMENDATIONS_VIEW);
const manage = requirePermission(PERMISSIONS.SETTINGS_MANAGE);

// ---------------------------------------------------------------------------
// EOS recommendation rules (readable by everyone who sees recommendations; editable by admins)
// ---------------------------------------------------------------------------
settingsRouter.get('/recommendation', viewRecommendations, async (_req, res) => {
  const config = await loadRecommendationConfig();
  res.json({ ...config, defaults: DEFAULT_THRESHOLDS, defaultPoints: DEFAULT_POINTS, generalRisks: GENERAL_RISKS, mitigationRisks: MITIGATION_RISKS, riskDisclaimer: RISK_DISCLAIMER });
});

const threshold = z
  .object({
    immediateMonths: z.number().int().min(1).max(120),
    mediumTermMonths: z.number().int().min(1).max(120),
    longTermMonths: z.number().int().min(1).max(240),
    baseLeadMonths: z.number().int().min(0).max(60),
    criticalExtraLeadMonths: z.number().int().min(0).max(24),
    completionBufferDays: z.number().int().min(0).max(365),
  })
  .refine((t) => t.immediateMonths < t.mediumTermMonths && t.mediumTermMonths < t.longTermMonths, {
    message: 'Windows must increase: immediate < medium-term < long-term',
  });

const pt = z.number().int().min(0).max(100);
const pointsSchema = z.object({
  phase: z.object({ REACHED: pt, IMMEDIATE: pt, MEDIUM_TERM: pt, LONG_TERM: pt, MONITOR: pt, NO_DATE: pt }),
  criticality: z.object({ HIGH: pt, MEDIUM: pt, LOW: pt, UNKNOWN: pt }),
  production: pt,
  noDecisionNear: pt,
  noDecisionFar: pt,
  noTargetDate: pt,
  overdue: pt,
  targetAfterEos: pt,
  startPassedNotStarted: pt,
  unmappedStatus: pt,
});

/** Flat "group.key" -> value view of the points, for the audit log. */
function flattenPoints(p) {
  const out = {};
  for (const [k, v] of Object.entries(p)) {
    if (typeof v === 'number') out[k] = v;
    else for (const [k2, v2] of Object.entries(v)) out[`${k}.${k2}`] = v2;
  }
  return out;
}

const recSchema = z.object({
  thresholds: z.object({ OS: threshold, DB: threshold, HW: threshold }),
  cutoffs: z
    .object({ critical: z.number().int().min(1).max(100), high: z.number().int().min(1).max(100), medium: z.number().int().min(1).max(100) })
    .refine((c) => c.medium < c.high && c.high < c.critical, { message: 'Cut-offs must increase: medium < high < critical' }),
  points: pointsSchema,
  approachingWindowMonths: z.number().int().min(1).max(60),
});

/** What saving these rules would change, without saving them (shown in the save confirmation). */
settingsRouter.post('/recommendation/preview', manage, async (req, res) => {
  const body = parse(recSchema, req.body);
  res.json(await previewRulesChange({ thresholds: body.thresholds, cutoffs: body.cutoffs, points: body.points }));
});

settingsRouter.put('/recommendation', manage, async (req, res) => {
  const user = currentUser(req);
  const body = parse(recSchema, req.body);
  const before = await loadRecommendationConfig();
  const changes = [];
  for (const cat of ['OS', 'DB', 'HW']) {
    for (const [k, v] of Object.entries(body.thresholds[cat])) {
      const old = before.thresholds[cat][k];
      if (old !== v) changes.push({ field: `${cat}.${k}`, oldValue: String(old), newValue: String(v) });
    }
  }
  for (const [k, v] of Object.entries(body.cutoffs)) {
    const old = before.cutoffs[k];
    if (old !== v) changes.push({ field: `cutoff.${k}`, oldValue: String(old), newValue: String(v) });
  }
  const oldPoints = flattenPoints(before.points);
  for (const [k, v] of Object.entries(flattenPoints(body.points))) {
    if (oldPoints[k] !== v) changes.push({ field: `points.${k}`, oldValue: String(oldPoints[k]), newValue: String(v) });
  }
  if (before.approachingWindowMonths !== body.approachingWindowMonths) {
    changes.push({ field: 'approachingWindowMonths', oldValue: String(before.approachingWindowMonths), newValue: String(body.approachingWindowMonths) });
  }
  if (changes.length === 0) return res.json({ changed: [], rulesVersion: before.rulesVersion });

  const rulesVersion = before.rulesVersion + 1;
  await prisma.$transaction(async (tx) => {
    for (const cat of ['OS', 'DB', 'HW']) {
      await tx.recommendationThreshold.upsert({
        where: { category: cat },
        update: { ...body.thresholds[cat], updatedById: user.id },
        create: { category: cat, ...body.thresholds[cat], updatedById: user.id },
      });
    }
    const set = (key, value) =>
      tx.appSetting.upsert({ where: { key }, update: { value: String(value), updatedById: user.id }, create: { key, value: String(value), valueType: 'number', updatedById: user.id } });
    await set(SETTING_KEYS.PRIORITY_CRITICAL_MIN, body.cutoffs.critical);
    await set(SETTING_KEYS.PRIORITY_HIGH_MIN, body.cutoffs.high);
    await set(SETTING_KEYS.PRIORITY_MEDIUM_MIN, body.cutoffs.medium);
    await set(SETTING_KEYS.APPROACHING_WINDOW_MONTHS, body.approachingWindowMonths);
    await set(SETTING_KEYS.RULES_VERSION, rulesVersion);
    const points = JSON.stringify(body.points);
    await tx.appSetting.upsert({
      where: { key: SETTING_KEYS.SCORE_POINTS },
      update: { value: points, updatedById: user.id },
      create: { key: SETTING_KEYS.SCORE_POINTS, value: points, valueType: 'json', description: 'Recommendation score points (JSON)', updatedById: user.id },
    });
    await writeAudit(tx, auditContext(req), {
      action: 'RECOMMENDATION_RULES_UPDATE',
      entityType: 'recommendation_rules',
      entityId: rulesVersion,
      summary: `EOS recommendation rules updated to version ${rulesVersion}`,
      changes,
    });
  });
  const n = await recomputeRecommendations();
  invalidateCache();
  res.json({ changed: changes, rulesVersion, recomputed: n });
});

// ---------------------------------------------------------------------------
// Patching recommendation rules (SLA phases, action timing, score points, cut-offs). Separate from the EOS rules: Patching is
// standalone. Priorities are computed in SQL on each request, so nothing is recomputed on save.
// ---------------------------------------------------------------------------
settingsRouter.get('/patching-scoring', requirePermission(PERMISSIONS.RECOMMENDATIONS_VIEW), async (_req, res) => {
  res.json({ ...(await loadPatchingScoring()), defaults: DEFAULT_PATCHING_SCORING });
});

const month = z.number().int().min(0).max(5);
const patchingScoringSchema = z.object({
  phases: z
    .object({ upcomingFromMonths: month.min(1), urgentFromMonths: month.min(1) })
    .refine((p) => p.upcomingFromMonths < p.urgentFromMonths, { message: 'Phases must increase: Upcoming starts before Urgent' }),
  timing: z
    .object({ startMonths: month, criticalEarlierMonths: month, finishBufferDays: z.number().int().min(0).max(179) })
    .refine((t) => t.criticalEarlierMonths <= t.startMonths, { message: 'Starting earlier for Critical or High cannot go before First Seen' }),
  points: z.object({
    phase: z.object({ PASSED: pt, URGENT: pt, UPCOMING: pt, PLANNED: pt, NO_DATE: pt }),
    ciso: z.object({ critical: pt, high: pt, medium: pt, low: pt, other: pt }),
    noTindakLanjut: pt,
    timelinePassed: pt,
    startPassedNotStarted: pt,
    unmappedStatus: pt,
  }),
  cutoffs: z
    .object({ critical: z.number().int().min(1).max(100), high: z.number().int().min(1).max(100), medium: z.number().int().min(1).max(100) })
    .refine((c) => c.medium < c.high && c.high < c.critical, { message: 'Cut-offs must increase: medium < high < critical' }),
});

/** Open findings whose priority would change, by old -> new priority (Resolved findings stay Low). */
settingsRouter.post('/patching-scoring/preview', manage, async (req, res) => {
  const next = parse(patchingScoringSchema, req.body);
  const current = await loadPatchingScoring();
  const today = todayUtc();
  const rows = await prisma.$queryRaw`
    SELECT ${patchingPrioritySql(today, current)} AS a, ${patchingPrioritySql(today, next)} AS b, COUNT(*) AS n
    ${PATCHING_FROM_SQL} GROUP BY a, b`;
  res.json({
    total: rows.reduce((s, r) => s + Number(r.n), 0),
    priorityMoves: rows.filter((r) => r.a !== r.b).map((r) => ({ from: r.a, to: r.b, count: Number(r.n) })),
  });
});

settingsRouter.put('/patching-scoring', manage, async (req, res) => {
  const user = currentUser(req);
  const body = parse(patchingScoringSchema, req.body);
  const before = await loadPatchingScoring();
  const flat = (s) => ({ ...flattenGroups(s.phases, 'phases'), ...flattenGroups(s.timing, 'timing'), ...flattenGroups(s.points, 'points'), ...flattenGroups(s.cutoffs, 'cutoff') });
  const old = flat(before);
  const changes = Object.entries(flat(body))
    .filter(([k, v]) => old[k] !== v)
    .map(([k, v]) => ({ field: k, oldValue: String(old[k]), newValue: String(v) }));
  if (changes.length === 0) return res.json({ changed: [] });
  const value = JSON.stringify(body);
  await prisma.$transaction(async (tx) => {
    await tx.appSetting.upsert({
      where: { key: PATCHING_SCORING_KEY },
      update: { value, updatedById: user.id },
      create: { key: PATCHING_SCORING_KEY, value, valueType: 'json', description: 'Patching recommendation rules: SLA phases, action timing, score points and cut-offs (JSON)', updatedById: user.id },
    });
    await writeAudit(tx, auditContext(req), {
      action: 'PATCHING_SCORING_UPDATE',
      entityType: 'patching_scoring',
      summary: `Patching recommendation rules updated (${changes.length} value${changes.length === 1 ? '' : 's'})`,
      changes,
    });
  });
  await refreshPatchingScoring(true);
  invalidateCache();
  res.json({ changed: changes });
});

/** { a: 1, b: { c: 2 } } -> { "prefix.a": 1, "prefix.b.c": 2 }, for the audit log. */
function flattenGroups(o, prefix) {
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'number') out[`${prefix}.${k}`] = v;
    else Object.assign(out, flattenGroups(v, `${prefix}.${k}`));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Value mappings (original workbook values -> standard values)
// ---------------------------------------------------------------------------
const STANDARD = {
  ACTION_STATUS: ['NOT_STARTED', 'IN_PROGRESS', 'PENDING', 'ON_HOLD', 'COMPLETED'],
  MITIGATION_TYPE: ['UPGRADE', 'MANAGE', 'TERMINATE', 'UNDECIDED'],
  CRITICALITY: ['HIGH', 'MEDIUM', 'LOW'],
};

settingsRouter.get('/value-mappings', view, async (_req, res) => {
  const [mappings, statuses, mitigations, crits] = await Promise.all([
    prisma.valueMapping.findMany({ orderBy: [{ mappingType: 'asc' }, { sourceValue: 'asc' }] }),
    prisma.$queryRaw`SELECT source_status AS v, COUNT(*) AS n FROM eos_actions WHERE deleted_at IS NULL AND source_status IS NOT NULL AND source_status <> '' GROUP BY source_status`,
    prisma.$queryRaw`SELECT tindak_lanjut_raw AS v, COUNT(*) AS n FROM eos_actions WHERE deleted_at IS NULL AND tindak_lanjut_raw IS NOT NULL AND tindak_lanjut_raw <> '' GROUP BY tindak_lanjut_raw`,
    prisma.$queryRaw`SELECT criticality AS v, COUNT(*) AS n FROM eos_records WHERE criticality IS NOT NULL AND criticality <> '' GROUP BY criticality`,
  ]);
  const mapped = new Set(mappings.map((m) => `${m.mappingType}|${normKey(m.sourceValue)}`));
  const usage = (type, rows) => rows.map((r) => ({ mappingType: type, sourceValue: r.v, count: Number(r.n), mapped: mapped.has(`${type}|${normKey(r.v)}`) }));
  res.json({
    mappings,
    standardValues: STANDARD,
    observed: [...usage('ACTION_STATUS', statuses), ...usage('MITIGATION_TYPE', mitigations), ...usage('CRITICALITY', crits)],
  });
});

const mappingSchema = z.object({
  mappingType: z.enum(['ACTION_STATUS', 'MITIGATION_TYPE', 'CRITICALITY']),
  sourceValue: z.string().trim().min(1).max(150),
  standardValue: z.string().trim().min(1).max(50),
});

/** Re-apply mappings to existing rows that came from the workbook (manual statuses are kept, except an unmapped one typed in the app). */
async function reapplyMappings(type, sourceValue) {
  invalidateValueMaps();
  const maps = await getValueMaps();
  if (type === 'ACTION_STATUS') {
    // Source values are matched ignoring case (as the mappings themselves are).
    const rows = await prisma.eosAction.findMany({ where: { sourceStatus: { equals: sourceValue, mode: 'insensitive' }, OR: [{ statusOrigin: { not: 'MANUAL' } }, { status: 'UNMAPPED' }] }, select: { id: true, eosRecordId: true } });
    const status = mapActionStatus(maps, sourceValue);
    if (rows.length) await prisma.eosAction.updateMany({ where: { id: { in: rows.map((r) => r.id) } }, data: { status, completedAt: status === 'COMPLETED' ? new Date() : null } });
    return rows.map((r) => r.eosRecordId);
  }
  if (type === 'MITIGATION_TYPE') {
    const rows = await prisma.eosAction.findMany({ where: { tindakLanjutRaw: { equals: sourceValue, mode: 'insensitive' } }, select: { id: true, eosRecordId: true } });
    if (rows.length) await prisma.eosAction.updateMany({ where: { id: { in: rows.map((r) => r.id) } }, data: { mitigationType: mapMitigation(maps, sourceValue) } });
    return rows.map((r) => r.eosRecordId);
  }
  const rows = await prisma.eosRecord.findMany({ where: { criticality: { equals: sourceValue, mode: 'insensitive' } }, select: { id: true } });
  return rows.map((r) => r.id);
}

settingsRouter.put('/value-mappings', manage, async (req, res) => {
  const user = currentUser(req);
  const body = parse(mappingSchema, req.body);
  if (!STANDARD[body.mappingType].includes(body.standardValue)) throw badRequest(`Standard value must be one of ${STANDARD[body.mappingType].join(', ')}`);
  // One mapping per source value, case ignored ("done" updates the mapping of "Done").
  const existing = await prisma.valueMapping.findFirst({ where: { mappingType: body.mappingType, sourceValue: { equals: body.sourceValue, mode: 'insensitive' } } });
  const saved = existing
    ? await prisma.valueMapping.update({ where: { id: existing.id }, data: { standardValue: body.standardValue, updatedById: user.id } })
    : await prisma.valueMapping.create({ data: { ...body, updatedById: user.id } });
  await writeAudit(prisma, auditContext(req), {
    action: 'VALUE_MAPPING_UPDATE',
    entityType: 'value_mapping',
    entityId: saved.id,
    summary: `${body.mappingType}: "${body.sourceValue}" → ${body.standardValue}`,
    changes: [{ field: `${body.mappingType}:${body.sourceValue}`, oldValue: existing?.standardValue ?? null, newValue: body.standardValue }],
  });
  const affected = await reapplyMappings(body.mappingType, body.sourceValue);
  if (affected.length) await recomputeRecommendations([...new Set(affected)]);
  invalidateCache();
  res.json({ mapping: saved, affectedRecords: new Set(affected).size });
});

settingsRouter.delete('/value-mappings/:id', manage, async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.valueMapping.findUnique({ where: { id } });
  if (!existing) throw notFound('Mapping not found');
  await prisma.valueMapping.delete({ where: { id } });
  await writeAudit(prisma, auditContext(req), {
    action: 'VALUE_MAPPING_DELETE',
    entityType: 'value_mapping',
    entityId: id,
    summary: `Removed mapping ${existing.mappingType}: "${existing.sourceValue}"`,
    changes: [{ field: `${existing.mappingType}:${existing.sourceValue}`, oldValue: existing.standardValue, newValue: null }],
  });
  const affected = await reapplyMappings(existing.mappingType, existing.sourceValue);
  if (affected.length) await recomputeRecommendations([...new Set(affected)]);
  invalidateCache();
  res.status(204).end();
});

// ---------------------------------------------------------------------------
// Saved column mappings (workbook header -> field), per category
// ---------------------------------------------------------------------------
settingsRouter.get('/column-mappings', view, async (req, res) => {
  const category = ['OS', 'DB', 'HW'].find((c) => c === req.query.category);
  const rows = await prisma.sourceColumnMapping.findMany({ where: category ? { category } : undefined, orderBy: [{ category: 'asc' }, { sourceHeader: 'asc' }] });
  res.json(rows.map((r) => ({ ...r, targetLabel: r.targetField === '' ? 'Preserve only' : (FIELD_BY_KEY.has(r.targetField) ? labelFor(FIELD_BY_KEY.get(r.targetField), r.category) : r.targetField) })));
});

settingsRouter.delete('/column-mappings/:id', manage, async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.sourceColumnMapping.findUnique({ where: { id } });
  if (!existing) throw notFound('Column mapping not found');
  await prisma.sourceColumnMapping.delete({ where: { id } });
  await writeAudit(prisma, auditContext(req), {
    action: 'COLUMN_MAPPING_DELETE',
    entityType: 'source_column_mapping',
    entityId: id,
    summary: `Removed saved column mapping ${existing.category} "${existing.sourceHeader}" → ${existing.targetField || 'preserve only'}`,
  });
  res.status(204).end();
});

// ---------------------------------------------------------------------------
// Viewer access options (only the permissions listed in VIEWER_CONFIGURABLE)
// ---------------------------------------------------------------------------
// One set of options per viewer role (Viewer · EOS and Viewer · Patching, split on 2026-11-27).
settingsRouter.get('/access', manage, async (_req, res) => {
  const roles = await prisma.role.findMany({ where: { code: { in: VIEWER_ROLES } }, include: { permissions: true }, orderBy: { id: 'asc' } });
  res.json({
    roles: roles.map((role) => ({
      code: role.code,
      name: role.name,
      description: role.description,
      options: VIEWER_CONFIGURABLE.map((p) => ({ permission: p, enabled: role.permissions.some((x) => x.permissionCode === p) })),
    })),
  });
});

const accessSchema = z.object({ role: z.enum(VIEWER_ROLES).default(ROLE_CODES.VIEWER), permission: z.string(), enabled: z.boolean() });

settingsRouter.put('/access', manage, async (req, res) => {
  const { role: roleCode, permission, enabled } = parse(accessSchema, req.body);
  if (!VIEWER_CONFIGURABLE.includes(permission)) throw badRequest('This permission cannot be changed for a viewer role');
  const role = await prisma.role.findUniqueOrThrow({ where: { code: roleCode } });
  const has = await prisma.rolePermission.findUnique({ where: { roleId_permissionCode: { roleId: role.id, permissionCode: permission } } });
  if (enabled && !has) await prisma.rolePermission.create({ data: { roleId: role.id, permissionCode: permission } });
  if (!enabled && has) await prisma.rolePermission.delete({ where: { roleId_permissionCode: { roleId: role.id, permissionCode: permission } } });
  if (enabled !== !!has) {
    await writeAudit(prisma, auditContext(req), {
      action: 'PERMISSION_CHANGE',
      entityType: 'role',
      entityId: role.id,
      summary: `${enabled ? 'Granted' : 'Revoked'} "${permission}" for the ${role.name} role`,
      changes: [{ field: permission, oldValue: has ? 'granted' : 'not granted', newValue: enabled ? 'granted' : 'not granted' }],
    });
  }
  res.json({ permission, enabled });
});

// ---------------------------------------------------------------------------
// Empty data (admins): backup first, then remove the chosen modules' data
// ---------------------------------------------------------------------------
settingsRouter.get('/data', manage, async (_req, res) => {
  res.json(await dataCounts());
});

/**
 * Emptying data is confirmed with the administrator's own password (2026-12-09, replaced typing
 * DELETE). Attempts are rate-limited so a left-open session cannot be used to guess it.
 */
const passwordLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many password attempts. Try again in a few minutes.' },
});
const passwordField = z.string().min(1, 'Enter your password').max(200);

async function checkOwnPassword(req, password) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: currentUser(req).id }, select: { passwordHash: true } });
  if (!(await verifyPassword(password, user.passwordHash))) throw badRequest('Wrong password.');
}

/** First step of the confirm dialog: the password is checked before the checklist appears. */
settingsRouter.post('/data/check-password', manage, passwordLimiter, async (req, res) => {
  const { password } = parse(z.object({ password: passwordField }), req.body);
  await checkOwnPassword(req, password);
  res.json({ ok: true });
});

const clearSchema = z.object({
  scopes: z.array(z.enum(DATA_SCOPES)).min(1, 'Choose at least one module to empty'),
  password: passwordField,
});
let clearing = false;

settingsRouter.post('/data/clear', manage, passwordLimiter, async (req, res) => {
  const { scopes, password } = parse(clearSchema, req.body);
  await checkOwnPassword(req, password);
  if (clearing) throw conflict('Data is already being emptied. Wait for it to finish.');
  clearing = true;
  try {
    const counts = await dataCounts();
    const wanted = scopes.filter((s) => !scopeEmpty(counts, s));
    if (!wanted.length) throw badRequest('The chosen modules are already empty.');
    const backupFile = await backupDatabase('pre-clear');
    const result = await clearData(wanted, auditContext(req), backupFile ? ` (backup: ${path.basename(backupFile)})` : '');
    res.json({ ...result, backupFile });
  } finally {
    clearing = false;
  }
});

export { Prisma };
