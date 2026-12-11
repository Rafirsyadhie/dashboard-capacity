import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { INVENTORY_COLUMNS, INVENTORY_VIEWS } from '../../domain/inventory.js';
import { addMonthsUtc, toIsoDate } from '../../lib/dates.js';
import { escapeLike, fieldOrderSql, normKeySql } from '../../lib/sql.js';
import { shortHostname } from '../../lib/text.js';

/**
 * Inventory list queries. Filters are bound parameters (Prisma.sql), never concatenated.
 *
 * EOS OS, EOS DB and EOS Hardware are looked up from the EOS records (LATERAL joins below):
 *  - same normalised IP address, and
 *  - the same Application (filled on both sides; trimmed, case ignored). Host name is not
 *    used (decided 2026-12-01).
 * An inventory row without a valid IP or without an Application gets no EOS record.
 * EOS OS: the OS sheet's EOS OS Date wins over the inventory's own EOS OS Date (decided
 * 2026-11-25, §5 Q10); the inventory's date is used only when no EOS OS record matches.
 * EOS DB prefers a record whose DB name contains the row's Database Type (then Version),
 * then the earliest EOS date; EOS Hardware takes the earliest EOS date.
 * EOS Hardware of a physical server without an EOS Hardware record: the EOS date typed for its
 * model on the hardware model reference (2026-12-11, choice A); a record always comes first.
 */

const list = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (v === undefined ? [] : (Array.isArray(v) ? v : [v]).map((s) => s.trim()).filter((s) => s.length > 0 && s.length <= 200)));
const text = z.string().trim().max(200).optional();

export const EMPTY_TOKEN = '__EMPTY__';
export const EOS_STATUSES = ['REACHED', 'WITHIN_6', 'WITHIN_12', 'WITHIN_24', 'LATER', 'NO_DATE'];

/** Columns that can be filtered by value (multi-select), keyed by filter name -> SQL column. */
export const VALUE_FILTERS = {
  klasifikasi: 'i.klasifikasi',
  systemEnvironment: 'i.system_environment',
  application: 'i.application',
  serverFunction: 'i.server_function',
  criticality: 'i.criticality',
  groupName: 'i.group_name',
  pic: 'i.pic',
  osName: 'i.os_name',
  osVersion: 'i.os_version',
  osVendor: 'i.os_vendor',
  isVirtual: 'i.is_virtual',
  lokasiServer: 'i.lokasi_server',
  lokasiVm: 'i.lokasi_vm',
  databaseType: 'i.database_type',
  databaseVersion: 'i.database_version',
  vendorHardware: 'i.vendor_hardware',
  hardwareModel: 'i.hardware_model',
};

export const viewSchema = z.enum(INVENTORY_VIEWS).default('all');

export const filterSchema = z.object({
  view: viewSchema,
  q: text,
  eosStatus: list.transform((v) => v.filter((x) => EOS_STATUSES.includes(x))),
  eosYear: list.transform((v) => v.map(Number).filter((n) => Number.isInteger(n))),
  ...Object.fromEntries(Object.keys(VALUE_FILTERS).map((k) => [k, list])),
});

/**
 * EOS records of an inventory row `i` (decided 2026-12-01): same normalised IP and the same
 * Application, both filled on both sides; the application is compared trimmed and ignoring case.
 * Expects `a` (infrastructure_assets), `r` (eos_records) and `app` (applications) in scope.
 */
export const EOS_MATCH = Prisma.sql`a.ip_address_normalized = i.ip_address_normalized
  AND TRIM(i.application) <> ''
  AND LOWER(TRIM(app.name)) = LOWER(TRIM(i.application))`;

export const FROM_SQL = Prisma.sql`
  FROM inventory_items i
  LEFT JOIN LATERAL (
    SELECT r.id, r.eos_date, od.os_normalized
    FROM infrastructure_assets a
    JOIN eos_records r ON r.asset_id = a.id AND r.category = 'OS'
    JOIN applications app ON app.id = r.application_id
    LEFT JOIN os_details od ON od.eos_record_id = r.id
    WHERE ${EOS_MATCH}
    ORDER BY r.eos_date IS NULL, r.eos_date, r.id
    LIMIT 1
  ) eos_os ON TRUE
  LEFT JOIN LATERAL (
    SELECT r.id, r.eos_date, dd.db_name
    FROM infrastructure_assets a
    JOIN eos_records r ON r.asset_id = a.id AND r.category = 'DB'
    JOIN applications app ON app.id = r.application_id
    LEFT JOIN database_details dd ON dd.eos_record_id = r.id
    WHERE ${EOS_MATCH}
    ORDER BY COALESCE(i.database_type IS NOT NULL AND (strpos(LOWER(dd.db_name), LOWER(i.database_type)) > 0 OR strpos(LOWER(i.database_type), LOWER(dd.db_technology)) > 0), FALSE) DESC,
      COALESCE(i.database_version IS NOT NULL AND strpos(LOWER(dd.db_name), LOWER(i.database_version)) > 0, FALSE) DESC,
      r.eos_date IS NULL, r.eos_date, r.id
    LIMIT 1
  ) edb ON TRUE
  LEFT JOIN LATERAL (
    SELECT r.id, r.eos_date, r.hardware_vendor, r.hardware_model
    FROM infrastructure_assets a
    JOIN eos_records r ON r.asset_id = a.id AND r.category = 'HW'
    JOIN applications app ON app.id = r.application_id
    WHERE ${EOS_MATCH}
    ORDER BY r.eos_date IS NULL, r.eos_date, r.id
    LIMIT 1
  ) ehw ON TRUE
  LEFT JOIN hardware_model_eos hm ON ${viewCondition('hardware')} AND hm.model_key = ${hwModelKeySql(Prisma.sql`i.hardware_model`)}`;

/** The hardware model key (domain/hardware-models.js hwModelKey) of a model column, in SQL. */
export function hwModelKeySql(expr) {
  return Prisma.sql`LEFT(${normKeySql(expr)}, 150)`;
}

/** Rows that belong to a view (decided with the project owner). */
export function viewCondition(view) {
  switch (view) {
    case 'db':
      // LOWER(): the sheet values are matched ignoring case, as they were on MySQL.
      return Prisma.sql`(LOWER(i.server_function) = 'database' OR (i.database_type IS NOT NULL AND i.database_type <> ''))`;
    case 'hardware':
      return Prisma.sql`LOWER(i.is_virtual) IN ('physic', 'physical', 'fisik')`;
    default:
      return null;
  }
}

/** EOS OS: the OS sheet's date when an EOS OS record matches, otherwise the row's own EOS OS Date. */
const EOS_OS_SQL = Prisma.sql`COALESCE(eos_os.eos_date, i.eos_os_date)`;

/** EOS Hardware: the record's date when one matches (even without a date), otherwise the date typed for the model. */
const EOS_HW_SQL = Prisma.sql`(CASE WHEN ehw.id IS NOT NULL THEN ehw.eos_date ELSE hm.reference_eos_date END)`;

/** Earliest of the OS, DB and Hardware EOS dates (NULL when none is known). */
const NEAREST_SQL = Prisma.sql`CAST(NULLIF(LEAST(COALESCE(${EOS_OS_SQL}, DATE '9999-12-31'), COALESCE(edb.eos_date, DATE '9999-12-31'), COALESCE(${EOS_HW_SQL}, DATE '9999-12-31')), DATE '9999-12-31') AS DATE)`;

/** The EOS date a view is about: OS for Server, DB for Database, Hardware for Hardware, nearest for All. */
export function viewEosSql(view) {
  if (view === 'db') return Prisma.sql`edb.eos_date`;
  if (view === 'hardware') return EOS_HW_SQL;
  if (view === 'server') return EOS_OS_SQL;
  return NEAREST_SQL;
}

export function eosStatusSql(expr, today) {
  return Prisma.sql`(CASE
    WHEN ${expr} IS NULL THEN 'NO_DATE'
    WHEN ${expr} < ${today} THEN 'REACHED'
    WHEN ${expr} <= ${addMonthsUtc(today, 6)} THEN 'WITHIN_6'
    WHEN ${expr} <= ${addMonthsUtc(today, 12)} THEN 'WITHIN_12'
    WHEN ${expr} <= ${addMonthsUtc(today, 24)} THEN 'WITHIN_24'
    ELSE 'LATER' END)`;
}

function inList(column, values) {
  if (values.length === 0) return null;
  // Compared as text: works the same for text and number columns (filter values arrive as text).
  const real = values.filter((v) => v !== EMPTY_TOKEN).map(String);
  const parts = [];
  if (real.length) parts.push(Prisma.sql`(${column})::text IN (${Prisma.join(real)})`);
  if (real.length !== values.length) parts.push(Prisma.sql`(${column} IS NULL OR (${column})::text = '')`);
  return parts.length === 1 ? parts[0] : Prisma.sql`(${Prisma.join(parts, ' OR ')})`;
}

export function buildWhere(f, today, opts = {}) {
  const c = [viewCondition(f.view)];
  if (f.q) {
    const like = escapeLike(f.q);
    c.push(Prisma.sql`(i.hostname ILIKE ${like} OR i.ip_address ILIKE ${like} OR i.ip_address_normalized ILIKE ${like}
      OR i.application ILIKE ${like} OR i.operating_system ILIKE ${like} OR i.database_type ILIKE ${like}
      OR i.pic ILIKE ${like} OR i.hardware_model ILIKE ${like} OR i.vendor_hardware ILIKE ${like})`);
  }
  for (const [key, column] of Object.entries(VALUE_FILTERS)) {
    c.push(inList(Prisma.raw(column), f[key]));
  }
  const eos = viewEosSql(f.view);
  if (f.eosYear.length) c.push(inList(Prisma.sql`EXTRACT(YEAR FROM ${eos})::int`, f.eosYear));
  if (!opts.skipEosStatus && f.eosStatus.length) c.push(Prisma.sql`${eosStatusSql(eos, today)} IN (${Prisma.join(f.eosStatus)})`);
  const conditions = c.filter((x) => x !== null);
  return conditions.length ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty;
}

// ---------------------------------------------------------------------------
// Sorting
// ---------------------------------------------------------------------------

const COLUMN_SQL = Object.fromEntries(
  INVENTORY_COLUMNS.map((c) => [c.key, `i.${c.key.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)}`]),
);
// Columns whose database name differs from the camel-case key.
COLUMN_SQL.ipAddress = 'inet_aton(i.ip_address_normalized)';

export const SORTS = {
  ...Object.fromEntries(Object.entries(COLUMN_SQL).map(([k, v]) => [k, Prisma.raw(v)])),
  criticality: fieldOrderSql(Prisma.sql`i.criticality`, ['Critical', 'Moderate', 'Non Critical']),
  eosOs: EOS_OS_SQL,
  eosDb: Prisma.sql`edb.eos_date`,
  eosHw: EOS_HW_SQL,
  eosNearest: NEAREST_SQL,
  updatedAt: Prisma.sql`i.updated_at`,
};

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
  sort: z.string().optional().transform((v) => (v && v in SORTS ? v : undefined)),
  dir: z.enum(['asc', 'desc']).optional(),
});

export const DEFAULT_SORT = { all: 'eosNearest', server: 'eosOs', db: 'eosDb', hardware: 'eosHw' };

export function orderBySql(view, sort, dir) {
  const key = sort ?? DEFAULT_SORT[view];
  const expr = SORTS[key];
  const d = (dir ?? (key === 'updatedAt' ? 'desc' : 'asc')) === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  // NULLs always last, then a stable tie-breaker.
  return Prisma.sql`ORDER BY (${expr}) IS NULL, ${expr} ${d}, i.hostname ASC, i.id ASC`;
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

export function selectSql(today) {
  return Prisma.sql`SELECT i.*,
    eos_os.id AS eos_os_record_id, eos_os.eos_date AS eos_os_record_date, eos_os.os_normalized AS eos_os_name, ${EOS_OS_SQL} AS eos_os_effective,
    edb.id AS eos_db_record_id, edb.eos_date AS eos_db_date, edb.db_name AS eos_db_name,
    ehw.id AS eos_hw_record_id, ehw.eos_date AS eos_hw_date, ehw.hardware_vendor AS eos_hw_vendor, ehw.hardware_model AS eos_hw_model,
    hm.reference_eos_date AS eos_hw_typed_date, hm.model_key AS eos_hw_model_key, hm.model AS eos_hw_typed_model,
    ${NEAREST_SQL} AS eos_nearest_date,
    ${eosStatusSql(Prisma.sql`i.eos_os_date`, today)} AS eos_os_status,
    ${eosStatusSql(EOS_OS_SQL, today)} AS eos_os_effective_status,
    ${eosStatusSql(Prisma.sql`edb.eos_date`, today)} AS eos_db_status,
    ${eosStatusSql(EOS_HW_SQL, today)} AS eos_hw_status,
    ${eosStatusSql(NEAREST_SQL, today)} AS eos_nearest_status`;
}

const str = (v) => (v === null || v === undefined ? null : String(v));
const num = (v) => (v === null || v === undefined ? null : Number(v));
const date = (v) => (v instanceof Date ? toIsoDate(v) : null);

export function mapRow(r) {
  return {
    id: Number(r.id),
    ipAddress: str(r.ip_address),
    ipAddressNormalized: str(r.ip_address_normalized),
    hostname: str(r.hostname),
    shortHostname: shortHostname(str(r.hostname)),
    klasifikasi: str(r.klasifikasi),
    systemEnvironment: str(r.system_environment),
    application: str(r.application),
    serverFunction: str(r.server_function),
    criticality: str(r.criticality),
    groupName: str(r.group_name),
    pic: str(r.pic),
    operatingSystem: str(r.operating_system),
    osName: str(r.os_name),
    osVersion: str(r.os_version),
    eosOsDate: date(r.eos_os_date),
    eosOsDateRaw: str(r.eos_os_date_raw),
    core: num(r.core),
    ramGb: num(r.ram_gb),
    totalDisk: num(r.total_disk),
    hardwareModel: str(r.hardware_model),
    vendorHardware: str(r.vendor_hardware),
    osVendor: str(r.os_vendor),
    isVirtual: str(r.is_virtual),
    lokasiServer: str(r.lokasi_server),
    lokasiVm: str(r.lokasi_vm),
    databaseType: str(r.database_type),
    databaseVersion: str(r.database_version),
    origin: str(r.origin),
    updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : null,
    // EOS OS: the OS sheet's date (recordId set), else the inventory's own EOS OS Date.
    eosOs:
      r.eos_os_record_id != null
        ? { recordId: Number(r.eos_os_record_id), date: date(r.eos_os_record_date), label: str(r.eos_os_name), source: 'os-sheet' }
        : r.eos_os_effective instanceof Date
          ? { recordId: null, date: date(r.eos_os_effective), label: null, source: 'inventory' }
          : null,
    /** The OS sheet and the inventory both have a date for this server, and they differ. */
    eosOsDiffers: r.eos_os_record_date instanceof Date && r.eos_os_date instanceof Date && date(r.eos_os_record_date) !== date(r.eos_os_date),
    eosDb: r.eos_db_record_id == null ? null : { recordId: Number(r.eos_db_record_id), date: date(r.eos_db_date), label: str(r.eos_db_name) },
    // EOS Hardware: the record (source eos-record), else the date typed for the model (source model).
    eosHw:
      r.eos_hw_record_id != null
        ? { recordId: Number(r.eos_hw_record_id), date: date(r.eos_hw_date), label: [r.eos_hw_vendor, r.eos_hw_model].filter(Boolean).join(' ') || null, source: 'eos-record' }
        : r.eos_hw_typed_date instanceof Date
          ? { recordId: null, date: date(r.eos_hw_typed_date), label: str(r.eos_hw_typed_model), modelKey: str(r.eos_hw_model_key), source: 'model' }
          : null,
    eosNearest: date(r.eos_nearest_date),
    status: {
      eosOsDate: str(r.eos_os_status),
      eosOs: str(r.eos_os_effective_status),
      eosDb: str(r.eos_db_status),
      eosHw: str(r.eos_hw_status),
      eosNearest: str(r.eos_nearest_status),
    },
  };
}
