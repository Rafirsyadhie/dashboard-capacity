import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { clean } from '../lib/text.js';
import { DEFAULT_VALUE_MAPPINGS } from './defaults.js';

/**
 * Dropdown lists (Settings → Dropdown lists, 2026-12-09): the choices for Status and Tindak Lanjut of
 * EOS and Patching. Each choice counts as a standard value (countsAs), which is what the rules use;
 * Patching Tindak Lanjut has none (only "decided or not" matters there).
 *
 * A value is read as a choice when it matches the choice's name or one of its "also read as" words,
 * case and spacing ignored. Rows store the choice's name. A value that matches nothing is kept as
 * written and is "not in the list": it counts as Unmapped (Status) or undecided (Tindak Lanjut)
 * until it is fixed in Settings.
 */
export const DROPDOWN_LISTS = {
  EOS_STATUS: { module: 'EOS', field: 'Status', countsAs: ['NOT_STARTED', 'IN_PROGRESS', 'PENDING', 'ON_HOLD', 'COMPLETED'] },
  EOS_TINDAK_LANJUT: { module: 'EOS', field: 'Tindak Lanjut', countsAs: ['UPGRADE', 'MANAGE', 'TERMINATE'] },
  PATCHING_STATUS: { module: 'PATCHING', field: 'Status', countsAs: ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'] },
  PATCHING_TINDAK_LANJUT: { module: 'PATCHING', field: 'Tindak Lanjut', countsAs: null },
};
export const LIST_KEYS = Object.keys(DROPDOWN_LISTS);

/** The starting choices, as seeded by the migration 20261209120000_dropdown_lists. */
export const DEFAULT_DROPDOWNS = {
  EOS_STATUS: [['Not Started', 'NOT_STARTED'], ['In Progress', 'IN_PROGRESS'], ['Pending', 'PENDING'], ['On Hold', 'ON_HOLD'], ['Done', 'COMPLETED']],
  EOS_TINDAK_LANJUT: [['Upgrade', 'UPGRADE'], ['Terminate', 'TERMINATE'], ['Manage', 'MANAGE']],
  PATCHING_STATUS: [['Not Started', 'NOT_STARTED'], ['In Progress', 'IN_PROGRESS'], ['Done', 'COMPLETED']],
  PATCHING_TINDAK_LANJUT: [['Assessment', null], ['Patch', null], ['Terminate', null], ['Upgrade', null]],
};

/** Starting "also read as" words: [list, word, countsAs]. */
const DEFAULT_ALIASES = [
  ...DEFAULT_VALUE_MAPPINGS.filter((m) => m.mappingType !== 'CRITICALITY').map((m) => [m.mappingType === 'ACTION_STATUS' ? 'EOS_STATUS' : 'EOS_TINDAK_LANJUT', m.sourceValue, m.standardValue]),
  ['PATCHING_STATUS', 'Not Done', 'IN_PROGRESS'],
  ['PATCHING_STATUS', 'Completed', 'COMPLETED'],
];

/** Case and spacing ignored. normSql() is the same in SQL. */
export function normValue(value) {
  return String(value).replace(/\s+/g, ' ').trim().toLowerCase();
}
export function normSql(column) {
  return Prisma.sql`LOWER(BTRIM(REGEXP_REPLACE(${column}, '\\s+', ' ', 'g')))`;
}

const BLANK = Symbol('blank');

function buildState(options, aliases) {
  const lists = Object.fromEntries(LIST_KEYS.map((key) => [key, { key, options: [], blank: [], lookup: new Map() }]));
  const byId = new Map();
  for (const o of [...options].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)) {
    const list = lists[o.list];
    if (!list) continue;
    const option = { id: o.id, label: o.label, countsAs: o.countsAs ?? null, sortOrder: o.sortOrder, aliases: [] };
    list.options.push(option);
    byId.set(o.id, option);
    list.lookup.set(normValue(o.label), option);
  }
  for (const a of [...aliases].sort((x, y) => x.value.localeCompare(y.value))) {
    const list = lists[a.list];
    if (!list) continue;
    const key = normValue(a.value);
    if (a.optionId === null || a.optionId === undefined) {
      list.blank.push({ id: a.id, value: a.value });
      if (!list.lookup.has(key)) list.lookup.set(key, BLANK);
      continue;
    }
    const option = byId.get(a.optionId);
    if (!option) continue;
    option.aliases.push({ id: a.id, value: a.value });
    // A choice's own name wins over another choice's "also read as" word.
    if (!list.lookup.has(key)) list.lookup.set(key, option);
  }
  return lists;
}

function defaultRows() {
  let id = 0;
  const options = LIST_KEYS.flatMap((list) => DEFAULT_DROPDOWNS[list].map(([label, countsAs], i) => ({ id: --id, list, label, countsAs, sortOrder: i + 1 })));
  const aliases = DEFAULT_ALIASES.flatMap(([list, value, countsAs]) => {
    if (options.some((o) => o.list === list && normValue(o.label) === normValue(value))) return [];
    const option = options.find((o) => o.list === list && o.countsAs === countsAs);
    if (!option && countsAs !== 'UNDECIDED') return [];
    return [{ id: --id, list, value, optionId: option?.id ?? null }];
  });
  return { options, aliases };
}

/** Lists with no choices yet (a database made from database/02_schema.sql) get the starting ones. */
async function seedEmptyLists(db, options) {
  const empty = LIST_KEYS.filter((key) => !options.some((o) => o.list === key));
  if (!empty.length) return false;
  const defaults = defaultRows();
  const run = typeof db.$transaction === 'function' ? (fn) => db.$transaction(fn) : (fn) => fn(db);
  await run(async (tx) => {
    const ids = new Map();
    for (const o of defaults.options.filter((x) => empty.includes(x.list))) {
      const created = await tx.dropdownOption.create({ data: { list: o.list, label: o.label, countsAs: o.countsAs, sortOrder: o.sortOrder } });
      ids.set(o.id, created.id);
    }
    for (const a of defaults.aliases.filter((x) => empty.includes(x.list))) {
      await tx.dropdownAlias.create({ data: { list: a.list, value: a.value, optionId: a.optionId === null ? null : ids.get(a.optionId) } });
    }
  });
  return true;
}

export async function loadDropdowns(db = prisma) {
  let [options, aliases] = await Promise.all([db.dropdownOption.findMany(), db.dropdownAlias.findMany()]);
  if (await seedEmptyLists(db, options)) [options, aliases] = await Promise.all([db.dropdownOption.findMany(), db.dropdownAlias.findMany()]);
  return buildState(options, aliases);
}

const MAX_AGE_MS = 5_000;
let current = (() => {
  const d = defaultRows();
  return buildState(d.options, d.aliases);
})();
let loadedAt = 0;

/** The lists in use (last loaded). */
export function dropdowns() {
  return current;
}

export async function refreshDropdowns(force = false) {
  if (force || Date.now() - loadedAt > MAX_AGE_MS) {
    try {
      current = await loadDropdowns();
    } catch (err) {
      // Tables not migrated yet: keep the lists in use (the starting ones) rather than failing every request.
      if (force) throw err;
      console.error('[dropdowns] could not load the dropdown lists:', err.message);
    }
    loadedAt = Date.now();
  }
  return current;
}

/** Express middleware: make sure the lists are fresh before a request reads or writes these values. */
export function withDropdowns(_req, _res, next) {
  refreshDropdowns().then(() => next(), next);
}

/**
 * How a value reads: blank (empty, or a "read as blank" word), a choice, or unknown (not in the list).
 * `value` is what a row stores: the choice's name, null for blank, the value as written when unknown.
 */
export function resolveValue(listKey, raw, state = current) {
  const v = clean(raw === null || raw === undefined ? null : String(raw));
  if (v === null) return { kind: 'blank', value: null };
  const hit = state[listKey].lookup.get(normValue(v));
  if (!hit) return { kind: 'unknown', value: v };
  if (hit === BLANK) return { kind: 'blank', value: null };
  return { kind: 'option', value: hit.label, option: hit, countsAs: hit.countsAs };
}

/** The value a row stores for this list. */
export function listValue(listKey, raw, state = current) {
  return resolveValue(listKey, raw, state).value;
}

export function isNotInList(listKey, raw, state = current) {
  return resolveValue(listKey, raw, state).kind === 'unknown';
}

/** Status lists: blank = Not started, a choice = what it counts as, not in the list = Unmapped. */
export function statusOf(listKey, raw, state = current) {
  const r = resolveValue(listKey, raw, state);
  if (r.kind === 'blank') return 'NOT_STARTED';
  return r.kind === 'option' ? r.countsAs : 'UNMAPPED';
}

/** EOS Tindak Lanjut: a choice = its mitigation path; blank or not in the list = undecided. */
export function mitigationOf(raw, state = current) {
  const r = resolveValue('EOS_TINDAK_LANJUT', raw, state);
  return r.kind === 'option' ? r.countsAs : 'UNDECIDED';
}

/** Patching Tindak Lanjut is decided only when it is one of the choices (blank or not in the list = undecided, 2026-12-09). */
export function tindakLanjutDecided(raw, state = current) {
  return resolveValue('PATCHING_TINDAK_LANJUT', raw, state).kind === 'option';
}

/** Choice names joined for a sentence: "Assessment, Patch or Terminate". */
export function choicesText(listKey, state = current) {
  const labels = state[listKey].options.map((o) => o.label);
  return labels.length <= 1 ? (labels[0] ?? '') : `${labels.slice(0, -1).join(', ')} or ${labels.at(-1)}`;
}

// ---------------------------------------------------------------------------
// SQL (bound parameters only)
// ---------------------------------------------------------------------------

const inSet = (expr, keys) => (keys.length ? Prisma.sql`${expr} IN (${Prisma.join(keys)})` : Prisma.sql`FALSE`);
const keysWhere = (list, pred) => [...list.lookup].filter(([, v]) => pred(v)).map(([k]) => k);
const blankSql = (column, n) => Prisma.sql`(${column} IS NULL OR ${n} = '')`;

/** A status column read through its list, as statusOf() does. */
export function statusSql(listKey, column, state = current) {
  const list = state[listKey];
  const n = normSql(column);
  const whens = DROPDOWN_LISTS[listKey].countsAs.map(
    (s) => Prisma.sql`WHEN ${inSet(n, keysWhere(list, (v) => v !== BLANK && v.countsAs === s))} THEN ${Prisma.raw(`'${s}'`)}`,
  );
  return Prisma.sql`(CASE WHEN ${blankSql(column, n)} OR ${inSet(n, keysWhere(list, (v) => v === BLANK))} THEN 'NOT_STARTED' ${Prisma.join(whens, ' ')} ELSE 'UNMAPPED' END)`;
}

/** True when the column holds a value that is not in the list. */
export function notInListSql(listKey, column, state = current) {
  const n = normSql(column);
  return Prisma.sql`(NOT ${blankSql(column, n)} AND NOT ${inSet(n, [...state[listKey].lookup.keys()])})`;
}

/** True when the column is blank, a "read as blank" word, or not in the list (not one of the choices). */
export function notAChoiceSql(listKey, column, state = current) {
  const n = normSql(column);
  return Prisma.sql`(${blankSql(column, n)} OR NOT ${inSet(n, keysWhere(state[listKey], (v) => v !== BLANK))})`;
}
