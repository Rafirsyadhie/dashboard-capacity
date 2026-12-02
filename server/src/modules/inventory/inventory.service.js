import { randomUUID } from 'node:crypto';
import { INVENTORY_COLUMN, INVENTORY_COLUMNS, inventoryKey, isPlaceholderEmpty, mapInventoryHeaders, parseNumberCell, SHORT_HOSTNAME } from '../../domain/inventory.js';
import { stringifyValue } from '../../lib/audit.js';
import { isExcelError, parseDateCell } from '../../lib/dates.js';
import { normalizeIpv4 } from '../../lib/ip.js';
import { prisma } from '../../lib/prisma.js';
import { clean, normKey } from '../../lib/text.js';
import { joinOs, parseOs } from '../../domain/normalize.js';
import { columnLetter, guessHeaderRow, headersOf } from '../imports/parser.js';

/** Convert one cell / form value into the stored value for a column. */
export function parseInventoryValue(col, input, text) {
  const shown = text ?? (input === null || input === undefined ? null : String(input));
  if (input === null || input === undefined || input === '' || (typeof input === 'string' && input.trim() === '')) return { value: null };
  if (typeof input === 'string' && (isExcelError(input) || isPlaceholderEmpty(input))) {
    return isExcelError(input) ? { value: null, problem: 'excel-error', message: `${col.header}: Excel error value "${input.trim()}" was left empty.` } : { value: null };
  }

  switch (col.type) {
    case 'date': {
      const p = parseDateCell(input);
      const raw = clean(shown, 100);
      if (p.status === 'ok') return { value: p.date, raw };
      return { value: null, raw, problem: 'invalid-date', message: `${col.header}: "${shown}" is not a valid date (kept as text, not used for EOS).` };
    }
    case 'int':
    case 'number': {
      const n = parseNumberCell(input);
      if (n === undefined) return { value: null, problem: 'invalid-number', message: `${col.header}: "${shown}" is not a number (left empty).` };
      if (n === null) return { value: null };
      if (col.type === 'int' && !Number.isInteger(n)) return { value: Math.round(n), problem: 'not-integer', message: `${col.header}: "${shown}" is not a whole number (rounded to ${Math.round(n)}).` };
      if (Math.abs(n) > 1e12) return { value: null, problem: 'invalid-number', message: `${col.header}: "${shown}" is too large (left empty).` };
      return { value: n };
    }
    default: {
      const s = typeof input === 'string' ? input : (shown ?? String(input));
      let v = clean(s);
      if (v === null) return { value: null };
      let problem;
      let message;
      if (col.maxLength && v.length > col.maxLength) {
        problem = 'too-long';
        message = `${col.header}: longer than ${col.maxLength} characters (shortened; the original stays in the source values).`;
        v = v.slice(0, col.maxLength);
      }
      if (col.type === 'ip' && !problem) {
        // A recoverable IP ("10,120,114,198", " 010.120.4.171") is stored in its dotted form.
        const ip = normalizeIpv4(v).normalized;
        if (ip) v = ip;
        else {
          problem = 'invalid-ip';
          message = `${col.header}: "${v}" is not a valid IPv4 address (kept as text; EOS DB and Hardware cannot be looked up).`;
        }
      }
      return { value: v, problem, message };
    }
  }
}

/**
 * OS: a combined Operating System value (the inventory sheet, or an old form) is split into
 * OS + OS Version; when OS / OS Version are given, the combined value is rebuilt from them.
 */
function deriveOs(out, values, base) {
  if ('osName' in values || 'osVersion' in values) {
    const name = 'osName' in values ? values.osName : (base?.osName ?? null);
    const version = 'osVersion' in values ? values.osVersion : (base?.osVersion ?? null);
    out.operatingSystem = joinOs(name, version);
  } else if ('operatingSystem' in values) {
    const { osName, osVersion } = parseOs(values.operatingSystem);
    out.osName = osName ? osName.slice(0, 100) : null;
    out.osVersion = osVersion ? osVersion.slice(0, 100) : null;
    out.operatingSystem = joinOs(osName, osVersion);
  }
}

/** Derived fields: OS / OS Version / combined OS, normalised IP and the duplicate-detection key. */
export function withDerived(values, base) {
  const out = { ...values };
  deriveOs(out, values, base);
  if ('ipAddress' in values) out.ipAddressNormalized = normalizeIpv4(values.ipAddress ?? null).normalized;
  const merged = { ...base, ...out };
  out.identityKey =
    inventoryKey({
      ipAddress: merged.ipAddress,
      ipAddressNormalized: merged.ipAddressNormalized,
      hostname: merged.hostname,
      databaseType: merged.databaseType,
    }) ?? '';
  return out;
}

export const FIELD_KEYS = INVENTORY_COLUMNS.map((c) => c.key);
const COMPARE_KEYS = [...FIELD_KEYS, 'eosOsDateRaw'];
/** Stored but not compared (rebuilt from OS + OS Version). */
const STORED_EXTRA = ['operatingSystem'];

/** Field-by-field changes (only keys present in `next`). */
export function diffInventory(before, next) {
  const changes = [];
  for (const key of COMPARE_KEYS) {
    if (!(key in next)) continue;
    const oldValue = stringifyValue(before [key]);
    const newValue = stringifyValue(next[key]);
    if (oldValue !== newValue) changes.push({ field: key, oldValue, newValue });
  }
  return changes;
}

export function labelOf(v) {
  return String(v.hostname ?? v.ipAddress ?? '(no name)');
}

/** Prisma data for create/update from parsed values (unknown keys dropped). */
export function toData(values) {
  const data = {};
  for (const key of [...FIELD_KEYS, ...STORED_EXTRA, 'eosOsDateRaw', 'ipAddressNormalized', 'identityKey']) if (key in values) data[key] = values[key];
  return data;
}

// ---------------------------------------------------------------------------
// Import preview
// ---------------------------------------------------------------------------

const TTL = 30 * 60_000;
const previews = new Map();

export function storePreview(p) {
  for (const [k, v] of previews) if (Date.now() - v.createdAt > TTL || v.userId === p.userId) previews.delete(k);
  previews.set(p.token, p);
}
export function getPreview(token, userId) {
  const p = previews.get(token);
  if (!p || p.userId !== userId || Date.now() - p.createdAt > TTL) return null;
  return p;
}
export const dropPreview = (token) => previews.delete(token);

/** The sheet whose header row recognises the most inventory columns. */
export function pickSheet(file, sheetName) {
  const candidates = file.sheets.filter((s) => s.rowCount > 0 && (!sheetName || s.name === sheetName));
  let best = null;
  for (const sheet of candidates) {
    // Try the guessed header row and the first five rows.
    const rowsToTry = [...new Set([guessHeaderRow(sheet), 1, 2, 3, 4, 5])].filter((r) => r <= sheet.rowCount);
    for (const headerRow of rowsToTry) {
      const recognised = mapInventoryHeaders(headersOf(sheet, headerRow)).filter((h) => h.key).length;
      if (!best || recognised > best.recognised) best = { sheet, headerRow, recognised };
    }
  }
  return best;
}

const hostKey = (v) =>
  `${String(v.ipAddressNormalized ?? v.ipAddress ?? '').toLowerCase()}|${String(v.hostname ?? '').toLowerCase()}`;

export async function buildPreview(args) {
  const picked = pickSheet(args.file, args.sheetName);
  if (!picked || picked.recognised === 0) {
    return { error: 'No inventory columns were recognised. The header row must contain columns such as Fullname, IP Address, Operating System and EOS OS Date (download the template).' };
  }
  const { sheet, headerRow } = picked;
  const mapped = mapInventoryHeaders(headersOf(sheet, headerRow));
  if (!mapped.some((m) => m.key === 'ipAddress' || m.key === 'hostname')) {
    return { error: 'The sheet needs a Fullname (or Hostname) or an IP Address column to identify each server.' };
  }

  const existing = await prisma.inventoryItem.findMany({ orderBy: { id: 'asc' } });
  const byKey = new Map();
  const byHost = new Map();
  for (const e of existing) {
    if (!byKey.has(e.identityKey)) byKey.set(e.identityKey, e);
    const hk = hostKey(e);
    byHost.set(hk, [...(byHost.get(hk) ?? []), e]);
  }

  // Pass 1: parse every row.
  const parsedRows = [];
  for (let r = headerRow + 1; r <= sheet.rowCount; r++) {
    const cells = sheet.rows.get(r);
    if (!cells || [...cells.values()].every((c) => !c.text || !c.text.trim())) continue;
    const values = {};
    const messages = [];
    const sourceValues = [];
    for (const m of mapped) {
      const cell = cells.get(m.columnIndex);
      // The short Hostname next to Fullname is derived by the app: not kept as an original value.
      if (m.duplicate && normKey(m.header) === normKey(SHORT_HOSTNAME.header)) continue;
      if (cell?.text) sourceValues.push({ columnIndex: m.columnIndex, sourceColumn: (m.header || columnLetter(m.columnIndex)).slice(0, 255), rawValue: cell?.text ?? null });
      if (!m.key) continue;
      const col = INVENTORY_COLUMN.get(m.key);
      const p = cell ? parseInventoryValue(col, cell.error ? cell.text : cell.value, cell.text) : { value: null };
      if (p.message) messages.push({ level: 'warning', text: p.message });
      const blank = p.value === null && !p.raw;
      // Blank cells keep existing values (decided on compare).
      values[m.key] = p.value;
      if (m.key === 'eosOsDate') values.eosOsDateRaw = p.raw ?? null;
      if (blank) values[`__blank_${m.key}`] = 1;
    }
    // The sheet's combined Operating System: split into OS + OS Version (a blank cell keeps both).
    if ('operatingSystem' in values) {
      const combined = values.operatingSystem;
      const blank = !!values.__blank_operatingSystem;
      delete values.operatingSystem;
      delete values.__blank_operatingSystem;
      const { osName, osVersion } = parseOs(combined);
      values.osName = osName ? osName.slice(0, 100) : null;
      values.osVersion = osVersion ? osVersion.slice(0, 100) : null;
      if (blank) {
        values.__blank_osName = 1;
        values.__blank_osVersion = 1;
      } else {
        values[OS_COMBINED_MARK] = combined;
      }
    }
    const derived = withDerived(values);
    const row = { rowNumber: r, outcome: 'NEW', label: labelOf(values), existingId: null, values: derived, sourceValues, changes: [], messages };
    if (!values.ipAddress && !values.hostname) {
      row.outcome = 'FAILED';
      row.messages.unshift({ level: 'error', text: 'Missing Fullname and IP Address: the row cannot be identified and was not imported.' });
    }
    parsedRows.push(row);
  }

  // Pass 2: duplicates within the file and comparison with existing rows.
  const seen = new Map();
  const fileHostCount = new Map();
  for (const row of parsedRows) if (row.outcome !== 'FAILED') fileHostCount.set(hostKey(row.values), (fileHostCount.get(hostKey(row.values)) ?? 0) + 1);
  const matched = new Set();
  const exactKeys = new Set(parsedRows.filter((r) => r.outcome !== 'FAILED').map((r) => String(r.values.identityKey)));

  for (const row of parsedRows) {
    if (row.outcome === 'FAILED') continue;
    const key = String(row.values.identityKey);
    const first = seen.get(key);
    if (first !== undefined) {
      row.outcome = 'DUPLICATE';
      row.messages.unshift({ level: 'warning', text: `Same Fullname, IP Address and Database Type as row ${first}; only the first occurrence is imported.` });
      continue;
    }
    seen.set(key, row.rowNumber);

    let target = byKey.get(key);
    if (!target) {
      // The same host with a different Database Type: update it when it is unambiguous on both sides.
      const hk = hostKey(row.values);
      const candidates = (byHost.get(hk) ?? []).filter((e) => !exactKeys.has(e.identityKey));
      if (candidates.length === 1 && fileHostCount.get(hk) === 1 && (byHost.get(hk) ?? []).length === 1) target = candidates[0];
    }
    if (target && matched.has(target.id)) target = undefined;

    if (!target) {
      row.outcome = 'NEW';
      stripBlankMarkers(row.values);
      continue;
    }
    matched.add(target.id);
    row.existingId = target.id;
    if (args.options.mode === 'INSERT_ONLY') {
      row.outcome = 'SKIPPED';
      stripBlankMarkers(row.values);
      continue;
    }
    // A blank cell never clears a stored value; clearing is done in the edit form.
    for (const k of Object.keys(row.values)) {
      if (!k.startsWith('__blank_')) continue;
      const field = k.slice('__blank_'.length);
      delete row.values[field];
      if (field === 'eosOsDate') delete row.values.eosOsDateRaw;
    }
    // Same Operating System as stored: keep OS / OS Version as they are (a manual correction survives).
    const combined = row.values[OS_COMBINED_MARK];
    if (combined !== undefined && normKey(target.operatingSystem ?? '') === normKey(combined ?? '')) {
      delete row.values.osName;
      delete row.values.osVersion;
      delete row.values.operatingSystem;
    }
    stripBlankMarkers(row.values);
    delete row.values.ipAddressNormalized;
    delete row.values.identityKey;
    row.values = withDerived(row.values, target);
    // Same EOS OS Date as stored: keep the stored original text, so a file exported from the
    // app (its own date format) does not count as a change (as for Patching, 2026-11-30).
    if ('eosOsDate' in row.values && stringifyValue(target.eosOsDate) === stringifyValue(row.values.eosOsDate)) delete row.values.eosOsDateRaw;
    row.changes = diffInventory(target, row.values);
    if (row.values.identityKey === target.identityKey) delete row.values.identityKey;
    row.outcome = row.changes.length ? 'UPDATE' : 'UNCHANGED';
  }

  const preview = {
    token: randomUUID(),
    userId: args.userId,
    createdAt: Date.now(),
    fileName: args.fileName,
    sheetName: sheet.name,
    headerRow,
    options: args.options,
    columns: mapped.map((m) => ({ columnIndex: m.columnIndex, letter: columnLetter(m.columnIndex), header: m.header, key: m.key, label: m.key ? INVENTORY_COLUMN.get(m.key).header : null })),
    rows: parsedRows,
  };
  storePreview(preview);
  return preview;
}

/** Marker of the original combined Operating System of an imported row (compared with the stored one). */
const OS_COMBINED_MARK = '__os_combined';

function stripBlankMarkers(values) {
  for (const k of Object.keys(values)) if (k.startsWith('__blank_') || k === OS_COMBINED_MARK) delete values[k];
}

export function summarizePreview(p) {
  const counts = { NEW: 0, UPDATE: 0, UNCHANGED: 0, SKIPPED: 0, FAILED: 0, DUPLICATE: 0 };
  let warnings = 0;
  for (const r of p.rows) {
    counts[r.outcome]++;
    warnings += r.messages.filter((m) => m.level === 'warning').length;
  }
  return { rows: p.rows.length, ...counts, warnings };
}

/** Writes a preview in one transaction. Returns the counts that were applied. */
export async function commitPreview(p, userId) {
  const counts = { created: 0, updated: 0 };
  await prisma.$transaction(
    async (tx) => {
      const sourceRows = [];
      const replaceSourcesFor = [];
      for (const row of p.rows) {
        if (row.outcome === 'NEW') {
          const created = await tx.inventoryItem.create({
            data: { ...toData(row.values), identityKey: String(row.values.identityKey ?? ''), origin: 'IMPORT', sourceRowNumber: row.rowNumber, createdById: userId, updatedById: userId },
            select: { id: true },
          });
          counts.created++;
          for (const s of row.sourceValues) sourceRows.push({ inventoryItemId: created.id, ...s });
        } else if (row.outcome === 'UPDATE' && row.existingId) {
          await tx.inventoryItem.update({ where: { id: row.existingId }, data: { ...toData(row.values), origin: 'IMPORT', sourceRowNumber: row.rowNumber, updatedById: userId } });
          counts.updated++;
          replaceSourcesFor.push(row.existingId);
          for (const s of row.sourceValues) sourceRows.push({ inventoryItemId: row.existingId, ...s });
        }
      }
      for (let i = 0; i < replaceSourcesFor.length; i += 1000) await tx.inventorySourceValue.deleteMany({ where: { inventoryItemId: { in: replaceSourcesFor.slice(i, i + 1000) } } });
      for (let i = 0; i < sourceRows.length; i += 2000) await tx.inventorySourceValue.createMany({ data: sourceRows.slice(i, i + 2000) });
    },
    { timeout: 15 * 60_000, maxWait: 30_000 },
  );
  return counts;
}
