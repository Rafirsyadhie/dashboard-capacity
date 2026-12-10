import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { currentUser, requirePermission } from '../auth/middleware.js';
import { PERMISSIONS } from '../auth/permissions.js';
import {
  DROPDOWN_LISTS,
  LIST_KEYS,
  loadDropdowns,
  mitigationOf,
  normSql,
  normValue,
  refreshDropdowns,
  resolveValue,
  statusOf,
  statusValue,
} from '../domain/dropdowns.js';
import { FIELD_BY_KEY } from '../domain/fields.js';
import { invalidateValueMaps } from '../domain/mappings.js';
import { mapPatchingHeaders } from '../domain/patching.js';
import { afterRecordsChanged } from '../domain/records/changes.js';
import { auditContext, writeAudit } from '../lib/audit.js';
import { invalidateCache } from '../lib/cache.js';
import { badRequest, HttpError, notFound, parse } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { clean } from '../lib/text.js';

/**
 * Settings → Dropdown lists (2026-12-09): the choices for Status and Tindak Lanjut of EOS and Patching.
 *
 * Rows store the choice's name, so a change that gives rows a new name (renaming a choice, adding an
 * "also read as" word, fixing a value that is not in the list, deleting a choice for a replacement)
 * rewrites those rows in the same transaction. Done rows keep "Done " + their Tindak Lanjut. EOS
 * follow-ups then take the standard status and mitigation path of their new choice, and their
 * recommendations are recomputed.
 */
export const dropdownsRouter = Router();

/** The lists are read by everyone who edits or views EOS or Patching (the edit forms need them). */
function view(req, _res, next) {
  const p = req.user?.permissions ?? [];
  if (!req.user) throw new HttpError(401, 'Authentication required');
  if (!p.includes(PERMISSIONS.RECORDS_VIEW) && !p.includes(PERMISSIONS.PATCHING_VIEW)) throw new HttpError(403, 'You do not have permission to perform this action');
  next();
}
const manage = requirePermission(PERMISSIONS.SETTINGS_MANAGE);

/** Where each list's values are stored. */
const TARGETS = {
  EOS_STATUS: { model: 'eosAction', field: 'sourceStatus', table: 'eos_actions', column: 'source_status', where: 'deleted_at IS NULL', eos: true },
  EOS_TINDAK_LANJUT: { model: 'eosAction', field: 'tindakLanjutRaw', table: 'eos_actions', column: 'tindak_lanjut_raw', where: 'deleted_at IS NULL', eos: true },
  PATCHING_STATUS: { model: 'patchingItem', field: 'status', table: 'patching_items', column: 'status', where: 'TRUE', eos: false },
  PATCHING_TINDAK_LANJUT: { model: 'patchingItem', field: 'tindakLanjut', table: 'patching_items', column: 'tindak_lanjut', where: 'TRUE', eos: false },
};

const MODULE_LABEL = { EOS: 'EOS', PATCHING: 'Patching' };
const listName = (key) => `${MODULE_LABEL[DROPDOWN_LISTS[key].module]} ${DROPDOWN_LISTS[key].field}`;

/** Stored values of a list with their row counts. */
async function usageOf(key, db = prisma) {
  const t = TARGETS[key];
  const col = Prisma.raw(t.column);
  const rows = await db.$queryRaw`SELECT ${col} AS v, COUNT(*)::int AS n FROM ${Prisma.raw(t.table)}
    WHERE ${Prisma.raw(t.where)} AND ${col} IS NOT NULL AND BTRIM(${col}) <> '' GROUP BY ${col}`;
  return rows.map((r) => ({ value: r.v, rows: Number(r.n) }));
}

/**
 * How many imported rows had each word in their original cell (the source values), case and spacing
 * ignored: rows store the choice's name, so this is where a file's own wording ("1. In Progress") is seen.
 * EOS cells are found by the column mapping of their import (or the standard header when there is none).
 */
async function originalCounts(key) {
  const t = TARGETS[key];
  let rows;
  if (t.eos) {
    const fieldKey = key === 'EOS_STATUS' ? 'summaryStatus' : 'tindakLanjut';
    const f = FIELD_BY_KEY.get(fieldKey);
    const headers = [...new Set([f.source, f.label, ...(f.aliases ?? [])].filter(Boolean).map(normValue))];
    rows = await prisma.$queryRaw`SELECT ${normSql(Prisma.sql`sv.raw_value`)} AS k, COUNT(DISTINCT sv.eos_record_id)::int AS n
      FROM eos_record_source_values sv
      LEFT JOIN import_column_mappings m ON m.batch_id = sv.import_batch_id AND m.column_index = sv.column_index
      WHERE sv.raw_value IS NOT NULL
        AND (m.target_field = ${fieldKey} OR (m.id IS NULL AND ${normSql(Prisma.sql`sv.source_column`)} IN (${Prisma.join(headers)})))
      GROUP BY 1`;
  } else {
    const columnKey = key === 'PATCHING_STATUS' ? 'status' : 'tindakLanjut';
    const columns = await prisma.$queryRaw`SELECT DISTINCT source_column AS c FROM patching_source_values`;
    const headers = columns.map((r) => r.c).filter((c) => mapPatchingHeaders([{ columnIndex: 0, header: c }])[0].key === columnKey);
    if (!headers.length) return new Map();
    rows = await prisma.$queryRaw`SELECT ${normSql(Prisma.sql`raw_value`)} AS k, COUNT(DISTINCT patching_item_id)::int AS n
      FROM patching_source_values WHERE raw_value IS NOT NULL AND source_column IN (${Prisma.join(headers)}) GROUP BY 1`;
  }
  return new Map(rows.map((r) => [r.k, Number(r.n)]));
}

function describeList(key, state, usage, originals = new Map()) {
  const withOriginals = (words) => words.map((w) => ({ ...w, originalRows: originals.get(normValue(w.value)) ?? 0 }));
  const list = state[key];
  const optionRows = new Map();
  const notInList = new Map();
  for (const u of usage) {
    const r = resolveValue(key, u.value, state);
    if (r.kind === 'option') optionRows.set(r.option.id, (optionRows.get(r.option.id) ?? 0) + u.rows);
    else if (r.kind === 'unknown') {
      const k = normValue(u.value);
      const seen = notInList.get(k);
      if (!seen) notInList.set(k, { value: r.value, rows: u.rows, top: u.rows });
      else {
        seen.rows += u.rows;
        if (u.rows > seen.top) Object.assign(seen, { value: r.value, top: u.rows });
      }
    }
  }
  return {
    key,
    module: DROPDOWN_LISTS[key].module,
    field: DROPDOWN_LISTS[key].field,
    countsAs: DROPDOWN_LISTS[key].countsAs,
    required: DROPDOWN_LISTS[key].required,
    tindakLanjut: DROPDOWN_LISTS[key].tindakLanjut ?? null,
    options: list.options.map((o) => ({ id: o.id, label: o.label, countsAs: o.countsAs, sortOrder: o.sortOrder, aliases: withOriginals(o.aliases), rows: optionRows.get(o.id) ?? 0 })),
    blank: withOriginals(list.blank),
    notInList: [...notInList.values()].map(({ value, rows }) => ({ value, rows })).sort((a, b) => b.rows - a.rows || a.value.localeCompare(b.value)),
  };
}

dropdownsRouter.get('/', view, async (req, res) => {
  const state = await refreshDropdowns(true);
  const usage = await Promise.all(LIST_KEYS.map((k) => usageOf(k)));
  // Original-cell counts are only needed by the Settings page (administrators).
  const settings = req.user.permissions?.includes(PERMISSIONS.SETTINGS_MANAGE);
  const originals = settings ? await Promise.all(LIST_KEYS.map((k) => originalCounts(k))) : [];
  res.json({ lists: LIST_KEYS.map((k, i) => describeList(k, state, usage[i], originals[i])) });
});

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------
const listParam = z.object({ list: z.enum(LIST_KEYS) });
const idParam = z.object({ id: z.coerce.number().int().positive() });
const word = z
  .string()
  .max(100, 'At most 100 characters')
  .transform((v) => clean(v) ?? '');
const label = word.pipe(z.string().min(1, 'Name is required'));
const aliasList = z
  .array(word)
  .max(200)
  .transform((arr) => {
    const seen = new Set();
    return arr.filter((v) => v && !seen.has(normValue(v)) && seen.add(normValue(v)));
  });

function checkCountsAs(key, countsAs) {
  const allowed = DROPDOWN_LISTS[key].countsAs;
  if (!allowed) return null;
  if (!countsAs || !allowed.includes(countsAs)) throw badRequest(`Counts as must be one of ${allowed.join(', ')}`, [{ path: 'countsAs', message: 'Choose what it counts as' }]);
  return countsAs;
}

/** A word may belong to one choice only (its name or an "also read as" word), case and spacing ignored. */
function checkFree(state, key, words, exceptOptionId = null) {
  for (const w of words) {
    const r = resolveValue(key, w, state, { exact: true });
    if (r.kind === 'option' && r.option.id !== exceptOptionId) throw badRequest(`"${w}" is already read as ${r.option.label}`, [{ path: 'label', message: `"${w}" is already read as ${r.option.label}` }]);
    if (r.kind === 'blank') throw badRequest(`"${w}" is already read as blank`, [{ path: 'label', message: `"${w}" is already read as blank` }]);
  }
}

/** The required values (Status: In Progress and Done) keep at least one choice, and a list is never empty. */
function checkKeepsChoices(state, key, removedId, newCountsAs = undefined) {
  const remaining = state[key].options
    .filter((o) => o.id !== removedId || newCountsAs !== undefined)
    .map((o) => (o.id === removedId ? { ...o, countsAs: newCountsAs } : o));
  if (!remaining.length) throw badRequest('A list needs at least one choice');
  for (const s of DROPDOWN_LISTS[key].required ?? []) {
    if (!remaining.some((o) => o.countsAs === s)) throw badRequest(`At least one choice must count as ${s.replace(/_/g, ' ').toLowerCase()}`);
  }
}

const findOption = async (id) => {
  const o = await prisma.dropdownOption.findUnique({ where: { id }, include: { aliases: true } });
  if (!o || !(o.list in DROPDOWN_LISTS)) throw notFound('Choice not found');
  return o;
};

// ---------------------------------------------------------------------------
// Rewriting rows
// ---------------------------------------------------------------------------

/** Give the rows holding any of `words` the value `to` (a choice's name, or null for blank). */
async function rewriteRows(tx, key, words, to, ctx) {
  const keys = [...new Set(words.filter(Boolean).map(normValue))];
  if (!keys.length) return { rows: 0, recordIds: [] };
  const t = TARGETS[key];
  const col = Prisma.raw(t.column);
  const hits = await tx.$queryRaw`SELECT id, ${col} AS v ${t.eos ? Prisma.sql`, eos_record_id` : Prisma.empty}
    FROM ${Prisma.raw(t.table)} WHERE ${Prisma.raw(t.where)} AND ${normSql(col)} IN (${Prisma.join(keys)})`;
  const changed = hits.filter((h) => h.v !== to);
  if (!changed.length) return { rows: 0, recordIds: [] };
  await tx[t.model].updateMany({ where: { id: { in: changed.map((h) => Number(h.id)) } }, data: { [t.field]: to } });
  if (!t.eos) return { rows: changed.length, recordIds: [] };
  await tx.eosActionHistory.createMany({
    data: changed.map((h) => ({
      actionId: Number(h.id), changeSetId: randomUUID(), changeType: 'UPDATED', fieldName: t.field,
      oldValue: h.v, newValue: to, note: ctx.note, changedById: ctx.userId,
    })),
  });
  return { rows: changed.length, recordIds: changed.map((h) => Number(h.eos_record_id)) };
}

/**
 * Status rows keep their text in step with the lists: the choice's name, and "Done " + the Tindak
 * Lanjut for Done (2026-12-10). Runs after a change to a Status list or its Tindak Lanjut list.
 * A row read as a choice that was deleted takes `replaced` (choice id → replacement id, or null for blank).
 */
async function syncStatusText(tx, key, before, after, replaced, ctx) {
  const statusKey = DROPDOWN_LISTS[key].tindakLanjut ? key : DROPDOWN_LISTS[key].status;
  const t = TARGETS[statusKey];
  const col = Prisma.raw(t.column);
  const tl = Prisma.raw(TARGETS[DROPDOWN_LISTS[statusKey].tindakLanjut].column);
  const rows = await tx.$queryRaw`SELECT id, ${col} AS v, ${tl} AS tl ${t.eos ? Prisma.sql`, eos_record_id` : Prisma.empty}
    FROM ${Prisma.raw(t.table)} WHERE ${Prisma.raw(t.where)} AND ${col} IS NOT NULL AND BTRIM(${col}) <> ''`;
  const byValue = new Map();
  for (const r of rows) {
    let to;
    const now = resolveValue(statusKey, r.v, after);
    if (now.kind === 'option') to = statusValue(statusKey, r.v, r.tl, after);
    else if (now.kind === 'unknown') {
      // Read as a choice before the change, but not any more (it no longer counts as Done, or was deleted).
      const was = resolveValue(statusKey, r.v, before);
      if (was.kind !== 'option') continue;
      const id = replaced.has(was.option.id) ? replaced.get(was.option.id) : was.option.id;
      if (id === null) to = null;
      else {
        const target = after[statusKey].options.find((o) => o.id === id);
        if (!target) continue;
        to = target.countsAs === 'COMPLETED' ? statusValue(statusKey, [target.label, was.suffix].filter(Boolean).join(' '), r.tl, after) : target.label;
      }
    } else continue;
    if (to === r.v) continue;
    if (!byValue.has(to)) byValue.set(to, []);
    byValue.get(to).push(r);
  }
  let count = 0;
  const recordIds = [];
  for (const [to, hits] of byValue) {
    count += hits.length;
    await tx[t.model].updateMany({ where: { id: { in: hits.map((h) => Number(h.id)) } }, data: { [t.field]: to } });
    if (!t.eos) continue;
    await tx.eosActionHistory.createMany({
      data: hits.map((h) => ({
        actionId: Number(h.id), changeSetId: randomUUID(), changeType: 'UPDATED', fieldName: t.field,
        oldValue: h.v, newValue: to, note: ctx.note, changedById: ctx.userId,
      })),
    });
    recordIds.push(...hits.map((h) => Number(h.eos_record_id)));
  }
  return { rows: count, recordIds };
}

/** EOS follow-ups take the standard status and mitigation path of their (new) choice. */
async function syncEosActions(tx, state, ctx) {
  const actions = await tx.eosAction.findMany({
    where: { deletedAt: null },
    select: { id: true, eosRecordId: true, tindakLanjutRaw: true, sourceStatus: true, status: true, statusOrigin: true, mitigationType: true, progressPercent: true },
  });
  const recordIds = [];
  for (const a of actions) {
    const data = {};
    const mitigationType = mitigationOf(a.tindakLanjutRaw, state);
    if (mitigationType !== a.mitigationType) data.mitigationType = mitigationType;
    // A status set by hand before Status was text (no Summary Status) is left alone.
    if (a.sourceStatus || a.statusOrigin !== 'MANUAL') {
      const status = statusOf('EOS_STATUS', a.sourceStatus, state);
      if (status !== a.status) {
        data.status = status;
        data.completedAt = status === 'COMPLETED' ? new Date() : null;
        if (status === 'COMPLETED' && a.progressPercent < 100) data.progressPercent = 100;
      }
    }
    if (!Object.keys(data).length) continue;
    await tx.eosAction.update({ where: { id: a.id }, data });
    const changeSetId = randomUUID();
    await tx.eosActionHistory.createMany({
      data: ['mitigationType', 'status'].filter((f) => f in data).map((f) => ({
        actionId: a.id, changeSetId, changeType: 'UPDATED', fieldName: f, oldValue: a[f], newValue: data[f], note: ctx.note, changedById: ctx.userId,
      })),
    });
    recordIds.push(a.eosRecordId);
  }
  return recordIds;
}

/**
 * Run one change: `apply(tx, state)` changes the list and returns the rewrites [{ words, to }], or
 * { rewrites, replaced } when a choice is deleted. Rows are rewritten, Status text kept in step,
 * EOS follow-ups re-counted and one audit entry written, all in one transaction.
 */
async function change(req, key, summary, apply) {
  const user = currentUser(req);
  const before = await refreshDropdowns(true);
  const ctx = { userId: user.id, note: `Settings → Dropdown lists: ${summary}` };
  const result = await prisma.$transaction(async (tx) => {
    const out = (await apply(tx, before)) ?? [];
    const { rewrites, replaced } = Array.isArray(out) ? { rewrites: out, replaced: new Map() } : out;
    let rows = 0;
    const recordIds = [];
    for (const r of rewrites) {
      const done = await rewriteRows(tx, key, r.words, r.to, ctx);
      rows += done.rows;
      recordIds.push(...done.recordIds);
    }
    const after = await loadDropdowns(tx);
    const synced = await syncStatusText(tx, key, before, after, replaced, ctx);
    rows += synced.rows;
    recordIds.push(...synced.recordIds);
    if (TARGETS[key].eos) recordIds.push(...(await syncEosActions(tx, after, ctx)));
    await writeAudit(tx, auditContext(req), {
      action: 'DROPDOWN_UPDATE',
      entityType: 'dropdown_list',
      entityId: key,
      summary: `${listName(key)}: ${summary}${rows ? ` (${rows} row${rows === 1 ? '' : 's'} updated)` : ''}`,
    });
    return { rows, recordIds: [...new Set(recordIds)] };
  }, { timeout: 120_000 });
  await refreshDropdowns(true);
  invalidateValueMaps();
  if (result.recordIds.length) await afterRecordsChanged(result.recordIds);
  else invalidateCache();
  return { rowsUpdated: result.rows };
}

const countsAsText = (s) => (s ? ` (counts as ${s.replace(/_/g, ' ').toLowerCase()})` : '');

// ---------------------------------------------------------------------------
// Choices
// ---------------------------------------------------------------------------
const createSchema = z.object({ label, countsAs: z.string().nullable().optional(), aliases: aliasList.optional() });

dropdownsRouter.post('/:list/options', manage, async (req, res) => {
  const { list: key } = parse(listParam, req.params);
  const body = parse(createSchema, req.body);
  const countsAs = checkCountsAs(key, body.countsAs);
  const aliases = (body.aliases ?? []).filter((a) => normValue(a) !== normValue(body.label));
  const out = await change(req, key, `added "${body.label}"${countsAsText(countsAs)}`, async (tx, state) => {
    checkFree(state, key, [body.label, ...aliases]);
    const last = state[key].options.at(-1);
    const created = await tx.dropdownOption.create({ data: { list: key, label: body.label, countsAs, sortOrder: (last?.sortOrder ?? 0) + 1, updatedById: currentUser(req).id } });
    if (aliases.length) await tx.dropdownAlias.createMany({ data: aliases.map((value) => ({ list: key, value, optionId: created.id, updatedById: currentUser(req).id })) });
    // Rows already holding the name (in other case or spacing) or one of its words take the name.
    return [{ words: [body.label, ...aliases], to: body.label }];
  });
  res.status(201).json(out);
});

const updateSchema = z.object({ label: label.optional(), countsAs: z.string().nullable().optional(), aliases: aliasList.optional() });

dropdownsRouter.patch('/options/:id', manage, async (req, res) => {
  const { id } = parse(idParam, req.params);
  const body = parse(updateSchema, req.body);
  const existing = await findOption(id);
  const key = existing.list;
  const newLabel = body.label ?? existing.label;
  const renamed = newLabel !== existing.label;
  const countsAs = body.countsAs === undefined ? existing.countsAs : checkCountsAs(key, body.countsAs);
  // The old name stays readable: it becomes an "also read as" word (unless only its case changed).
  let aliases = body.aliases ?? existing.aliases.map((a) => a.value);
  if (renamed && normValue(existing.label) !== normValue(newLabel)) aliases = [...aliases, existing.label];
  const seen = new Set([normValue(newLabel)]);
  aliases = aliases.filter((a) => !seen.has(normValue(a)) && seen.add(normValue(a)));

  const parts = [];
  if (renamed) parts.push(`renamed "${existing.label}" to "${newLabel}"`);
  if (countsAs !== existing.countsAs) parts.push(`"${newLabel}" now counts as ${countsAs.replace(/_/g, ' ').toLowerCase()}`);
  const added = aliases.filter((a) => !existing.aliases.some((x) => normValue(x.value) === normValue(a)));
  const removed = existing.aliases.filter((x) => !aliases.some((a) => normValue(a) === normValue(x.value)));
  if (added.length || removed.length) parts.push(`"also read as" of "${newLabel}": ${[...added.map((a) => `+${a}`), ...removed.map((a) => `−${a.value}`)].join(', ')}`);
  if (!parts.length) return res.json({ rowsUpdated: 0 });

  const out = await change(req, key, parts.join('; '), async (tx, state) => {
    checkFree(state, key, [newLabel, ...aliases], id);
    if (countsAs !== existing.countsAs) checkKeepsChoices(state, key, id, countsAs);
    await tx.dropdownOption.update({ where: { id }, data: { label: newLabel, countsAs, updatedById: currentUser(req).id } });
    if (removed.length) await tx.dropdownAlias.deleteMany({ where: { id: { in: removed.map((a) => a.id) } } });
    if (added.length) await tx.dropdownAlias.createMany({ data: added.map((value) => ({ list: key, value, optionId: id, updatedById: currentUser(req).id })) });
    return [{ words: [newLabel, existing.label, ...aliases], to: newLabel }];
  });
  res.json(out);
});

const orderSchema = z.object({ ids: z.array(z.coerce.number().int().positive()).min(1).max(500) });

dropdownsRouter.post('/:list/order', manage, async (req, res) => {
  const { list: key } = parse(listParam, req.params);
  const { ids } = parse(orderSchema, req.body);
  const state = await refreshDropdowns(true);
  const current = state[key].options.map((o) => o.id);
  if (ids.length !== current.length || !current.every((x) => ids.includes(x))) throw badRequest('Give every choice of the list once');
  await prisma.$transaction(async (tx) => {
    for (const [i, optionId] of ids.entries()) await tx.dropdownOption.update({ where: { id: optionId }, data: { sortOrder: i + 1 } });
    await writeAudit(tx, auditContext(req), { action: 'DROPDOWN_UPDATE', entityType: 'dropdown_list', entityId: key, summary: `${listName(key)}: order changed` });
  });
  await refreshDropdowns(true);
  res.json({ rowsUpdated: 0 });
});

const deleteSchema = z.object({ replacementId: z.coerce.number().int().positive().nullable().optional(), blank: z.boolean().optional() });

dropdownsRouter.delete('/options/:id', manage, async (req, res) => {
  const { id } = parse(idParam, req.params);
  const body = parse(deleteSchema, req.body ?? {});
  const existing = await findOption(id);
  const key = existing.list;
  const words = [existing.label, ...existing.aliases.map((a) => a.value)];
  const usage = await usageOf(key);
  const state = await refreshDropdowns(true);
  const used = usage.filter((u) => resolveValue(key, u.value, state).option?.id === id).reduce((n, u) => n + u.rows, 0);
  const replacement = body.replacementId ? await findOption(body.replacementId) : null;
  if (replacement && (replacement.list !== key || replacement.id === id)) throw badRequest('The replacement must be another choice of the same list');
  if (used && !replacement && !body.blank) throw badRequest(`${used} row${used === 1 ? ' uses' : 's use'} "${existing.label}": choose a replacement or blank first`);

  const target = replacement ? `replaced by "${replacement.label}"` : body.blank ? 'replaced by blank' : null;
  const out = await change(req, key, `deleted "${existing.label}"${target ? `, ${target}` : ''}`, async (tx, s) => {
    checkKeepsChoices(s, key, id);
    await tx.dropdownOption.delete({ where: { id } });
    if (!replacement && !body.blank) return [];
    // Its words stay readable, now as the replacement (or as blank).
    const keep = words.filter((w) => !replacement || normValue(w) !== normValue(replacement.label));
    if (keep.length) await tx.dropdownAlias.createMany({ data: keep.map((value) => ({ list: key, value, optionId: replacement?.id ?? null, updatedById: currentUser(req).id })) });
    return { rewrites: [{ words, to: replacement?.label ?? null }], replaced: new Map([[id, replacement?.id ?? null]]) };
  });
  res.json(out);
});

// ---------------------------------------------------------------------------
// Values not in the list, and "read as blank" words
// ---------------------------------------------------------------------------
const valueSchema = z.object({ value: label, optionId: z.coerce.number().int().positive().nullable() });

/** Fix a value that is not in the list: read it as a choice (optionId) or as blank (optionId null). */
dropdownsRouter.post('/:list/values', manage, async (req, res) => {
  const { list: key } = parse(listParam, req.params);
  const body = parse(valueSchema, req.body);
  const option = body.optionId ? await findOption(body.optionId) : null;
  if (option && option.list !== key) throw badRequest('The choice must be in the same list');
  const out = await change(req, key, option ? `"${body.value}" read as "${option.label}"` : `"${body.value}" read as blank`, async (tx, state) => {
    checkFree(state, key, [body.value]);
    await tx.dropdownAlias.create({ data: { list: key, value: body.value, optionId: option?.id ?? null, updatedById: currentUser(req).id } });
    return [{ words: [body.value], to: option?.label ?? null }];
  });
  res.status(201).json(out);
});

const blankWordSchema = z.object({
  optionId: z.coerce.number().int().positive().optional(),
  newChoice: z.boolean().optional(),
  countsAs: z.string().nullable().optional(),
});

/**
 * Read a "read as blank" word as a choice instead: an existing one (optionId) or a new choice with the
 * word as its name (newChoice). Rows that are blank now stay blank (decided 2026-12-10); later imports
 * and forms read the word as the choice.
 */
dropdownsRouter.patch('/aliases/:id', manage, async (req, res) => {
  const { id } = parse(idParam, req.params);
  const body = parse(blankWordSchema, req.body);
  const alias = await prisma.dropdownAlias.findUnique({ where: { id } });
  if (!alias || !(alias.list in DROPDOWN_LISTS)) throw notFound('Word not found');
  if (alias.optionId !== null) throw badRequest('Only a word read as blank can be changed here');
  const key = alias.list;
  const userId = currentUser(req).id;
  if (body.newChoice) {
    const countsAs = checkCountsAs(key, body.countsAs);
    const out = await change(req, key, `"${alias.value}" no longer read as blank, added as a choice${countsAsText(countsAs)}`, async (tx, state) => {
      await tx.dropdownAlias.delete({ where: { id } });
      const last = state[key].options.at(-1);
      await tx.dropdownOption.create({ data: { list: key, label: alias.value, countsAs, sortOrder: (last?.sortOrder ?? 0) + 1, updatedById: userId } });
      return [{ words: [alias.value], to: alias.value }];
    });
    return res.json(out);
  }
  if (!body.optionId) throw badRequest('Choose a choice', [{ path: 'optionId', message: 'Choose a choice' }]);
  const option = await findOption(body.optionId);
  if (option.list !== key) throw badRequest('The choice must be in the same list');
  const out = await change(req, key, `"${alias.value}" read as "${option.label}" instead of blank`, async (tx) => {
    await tx.dropdownAlias.update({ where: { id }, data: { optionId: option.id, updatedById: userId } });
    return [{ words: [alias.value], to: option.label }];
  });
  res.json(out);
});

/** Remove a "read as blank" word. Rows are not changed (they were already made blank). */
dropdownsRouter.delete('/aliases/:id', manage, async (req, res) => {
  const { id } = parse(idParam, req.params);
  const alias = await prisma.dropdownAlias.findUnique({ where: { id } });
  if (!alias || !(alias.list in DROPDOWN_LISTS)) throw notFound('Word not found');
  const out = await change(req, alias.list, `"${alias.value}" no longer read as blank`, async (tx) => {
    await tx.dropdownAlias.delete({ where: { id } });
    return [];
  });
  res.json(out);
});
