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
 *
 * Status (team rule, 2026-12-10): choices count as In progress or Completed only; blank means Not started.
 * Done follows the Tindak Lanjut: a row stores "Done Upgrade", "Done Terminate", "Done Patch"…
 * A value that starts with a Done choice's name (or one of its words) and a space reads as that
 * choice, so "Done Terminate" and "2. Done Upgrade" are Done.
 */
export const DROPDOWN_LISTS = {
  EOS_STATUS: { module: 'EOS', field: 'Status', countsAs: ['IN_PROGRESS', 'COMPLETED'], required: ['IN_PROGRESS', 'COMPLETED'], tindakLanjut: 'EOS_TINDAK_LANJUT' },
  EOS_TINDAK_LANJUT: { module: 'EOS', field: 'Tindak Lanjut', countsAs: ['UPGRADE', 'MANAGE', 'TERMINATE'], required: ['UPGRADE', 'MANAGE', 'TERMINATE'], status: 'EOS_STATUS' },
  PATCHING_STATUS: { module: 'PATCHING', field: 'Status', countsAs: ['IN_PROGRESS', 'COMPLETED'], required: ['IN_PROGRESS', 'COMPLETED'], tindakLanjut: 'PATCHING_TINDAK_LANJUT' },
  PATCHING_TINDAK_LANJUT: { module: 'PATCHING', field: 'Tindak Lanjut', countsAs: null, required: [], status: 'PATCHING_STATUS' },
};
export const LIST_KEYS = Object.keys(DROPDOWN_LISTS);

/**
 * The starting choices, as left by the migrations 20261209120000_dropdown_lists and
 * 20261210090000_done_follows_tindak_lanjut.
 */
export const DEFAULT_DROPDOWNS = {
  EOS_STATUS: [['In Progress', 'IN_PROGRESS'], ['Done', 'COMPLETED']],
  EOS_TINDAK_LANJUT: [['Upgrade', 'UPGRADE'], ['Terminate', 'TERMINATE'], ['Manage', 'MANAGE']],
  PATCHING_STATUS: [['In Progress', 'IN_PROGRESS'], ['Done', 'COMPLETED']],
  PATCHING_TINDAK_LANJUT: [['Assessment', null], ['Patch', null], ['Terminate', null], ['Upgrade', null]],
};

/** Status wording of the team's files, for both Status lists: [word, countsAs], null = read as blank. */
const STATUS_WORDS = [
  ['1. In Progress', 'IN_PROGRESS'],
  ['In Progress Completion', 'IN_PROGRESS'],
  ['2. Done', 'COMPLETED'],
  ['Completed', 'COMPLETED'],
  ['Not Started', null],
];

/** Starting "also read as" words: [list, word, countsAs], null = read as blank. */
export const DEFAULT_ALIASES = [
  ...DEFAULT_VALUE_MAPPINGS.filter((m) => m.mappingType === 'MITIGATION_TYPE').map((m) => ['EOS_TINDAK_LANJUT', m.sourceValue, m.standardValue === 'UNDECIDED' ? null : m.standardValue]),
  ...STATUS_WORDS.map(([w, s]) => ['EOS_STATUS', w, s]),
  // Older demo wording: Pending and On Hold count as In Progress (2026-12-10).
  ...['3. Pending', 'Pending', '4. On Hold', 'On Hold'].map((w) => ['EOS_STATUS', w, 'IN_PROGRESS']),
  ...STATUS_WORDS.map(([w, s]) => ['PATCHING_STATUS', w, s]),
  ['PATCHING_STATUS', 'Not Done', 'IN_PROGRESS'],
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
  const lists = Object.fromEntries(LIST_KEYS.map((key) => [key, { key, options: [], blank: [], lookup: new Map(), prefixes: [] }]));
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
  // Status lists: "Done …" reads as the Done choice. Longest first, so "2. done" is tried before "done".
  for (const list of Object.values(lists)) {
    if (!DROPDOWN_LISTS[list.key].tindakLanjut) continue;
    list.prefixes = [...list.lookup]
      .filter(([, v]) => v !== BLANK && v.countsAs === 'COMPLETED')
      .map(([k, option]) => [k, option])
      .sort((a, b) => b[0].length - a[0].length);
  }
  return lists;
}

function defaultRows() {
  let id = 0;
  const options = LIST_KEYS.flatMap((list) => DEFAULT_DROPDOWNS[list].map(([label, countsAs], i) => ({ id: --id, list, label, countsAs, sortOrder: i + 1 })));
  const aliases = DEFAULT_ALIASES.flatMap(([list, value, countsAs]) => {
    if (options.some((o) => o.list === list && normValue(o.label) === normValue(value))) return [];
    const option = countsAs === null ? null : options.find((o) => o.list === list && o.countsAs === countsAs);
    if (option === undefined) return [];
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
 * A Status value read as Done by its start ("Done Terminate") also gives the rest as `suffix`.
 * `exact` reads names and words only, without the "Done …" rule.
 */
export function resolveValue(listKey, raw, state = current, { exact = false } = {}) {
  const v = clean(raw === null || raw === undefined ? null : String(raw));
  if (v === null) return { kind: 'blank', value: null };
  const list = state[listKey];
  const k = normValue(v);
  const hit = list.lookup.get(k);
  if (hit === BLANK) return { kind: 'blank', value: null };
  if (hit) return { kind: 'option', value: hit.label, option: hit, countsAs: hit.countsAs };
  if (!exact) {
    for (const [p, option] of list.prefixes) {
      if (!k.startsWith(`${p} `)) continue;
      const suffix = v.replace(/\s+/g, ' ').trim().slice(p.length).trim();
      return { kind: 'option', value: `${option.label} ${suffix}`.slice(0, MAX_VALUE), option, countsAs: option.countsAs, suffix };
    }
  }
  return { kind: 'unknown', value: v };
}

/** Stored values are at most 100 characters (the columns are VARCHAR(100)). */
const MAX_VALUE = 100;

/** The value a row stores for this list. */
export function listValue(listKey, raw, state = current) {
  return resolveValue(listKey, raw, state).value;
}

/**
 * The value a row stores for a Status list, given its Tindak Lanjut: Done becomes "Done " + the
 * Tindak Lanjut (a blank Tindak Lanjut keeps what followed Done, or plain "Done"); any other value as
 * listValue() gives it.
 */
export function statusValue(listKey, raw, tindakLanjutRaw, state = current) {
  const r = resolveValue(listKey, raw, state);
  if (r.kind !== 'option' || r.countsAs !== 'COMPLETED') return r.value;
  const tl = resolveValue(DROPDOWN_LISTS[listKey].tindakLanjut, tindakLanjutRaw, state).value;
  const suffix = tl ?? (r.suffix || null);
  return suffix ? `${r.option.label} ${suffix}`.slice(0, MAX_VALUE) : r.option.label;
}

/**
 * A Done value naming a different Tindak Lanjut than the row has ("Done Terminate" with Upgrade).
 * Returns { written, saved } for the import warning, or null.
 */
export function doneConflict(listKey, raw, tindakLanjutRaw, state = current) {
  const r = resolveValue(listKey, raw, state);
  if (r.kind !== 'option' || r.countsAs !== 'COMPLETED' || !r.suffix) return null;
  const tl = resolveValue(DROPDOWN_LISTS[listKey].tindakLanjut, tindakLanjutRaw, state).value;
  if (!tl || normValue(tl) === normValue(r.suffix)) return null;
  return { written: clean(String(raw)), saved: statusValue(listKey, raw, tindakLanjutRaw, state) };
}

/**
 * In the app, Done is chosen only once a Tindak Lanjut is set (2026-12-10). A Done without one that
 * came from a file is left alone until Status or Tindak Lanjut is changed. `next` and `before` are
 * { status, tindakLanjut } (before is null for a new row). Returns the field to flag, or null.
 */
export function doneWithoutTindakLanjut(listKey, next, before, state = current) {
  if (clean(next.tindakLanjut ?? null) || statusOf(listKey, next.status, state) !== 'COMPLETED') return null;
  const wasDone = before && statusOf(listKey, before.status, state) === 'COMPLETED';
  if (wasDone && !clean(before.tindakLanjut ?? null)) return null;
  return wasDone ? 'tindakLanjut' : 'status';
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
/** The "Done …" rule: the value starts with a Done choice's name or word and a space. */
const prefixSql = (list, n) =>
  list.prefixes.length ? Prisma.sql`(${Prisma.join(list.prefixes.map(([p]) => Prisma.sql`strpos(${n}, ${`${p} `}) = 1`), ' OR ')})` : Prisma.sql`FALSE`;

/** A status column read through its list, as statusOf() does. */
export function statusSql(listKey, column, state = current) {
  const list = state[listKey];
  const n = normSql(column);
  const whens = DROPDOWN_LISTS[listKey].countsAs.map(
    (s) => Prisma.sql`WHEN ${inSet(n, keysWhere(list, (v) => v !== BLANK && v.countsAs === s))} THEN ${Prisma.raw(`'${s}'`)}`,
  );
  return Prisma.sql`(CASE WHEN ${blankSql(column, n)} OR ${inSet(n, keysWhere(list, (v) => v === BLANK))} THEN 'NOT_STARTED' ${Prisma.join(whens, ' ')} WHEN ${prefixSql(list, n)} THEN 'COMPLETED' ELSE 'UNMAPPED' END)`;
}

/** True when the column holds a value that is not in the list. */
export function notInListSql(listKey, column, state = current) {
  const list = state[listKey];
  const n = normSql(column);
  return Prisma.sql`(NOT ${blankSql(column, n)} AND NOT ${inSet(n, [...list.lookup.keys()])} AND NOT ${prefixSql(list, n)})`;
}

/** True when the column is blank, a "read as blank" word, or not in the list (not one of the choices). */
export function notAChoiceSql(listKey, column, state = current) {
  const list = state[listKey];
  const n = normSql(column);
  return Prisma.sql`(${blankSql(column, n)} OR NOT (${inSet(n, keysWhere(list, (v) => v !== BLANK))} OR ${prefixSql(list, n)}))`;
}
