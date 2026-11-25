import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { PATCHING_STORED_COLUMNS } from '../../domain/patching';
import { addDaysUtc, toIsoDate } from '../../lib/dates';

/**
 * Patching list queries. Filters are bound parameters (Prisma.sql), never concatenated.
 * Computed on the day: Count Days = |Timeline − today| (the sheet formula) and the SLA due
 * date = First Seen (calendar date) + sla_cisa days.
 */

const list = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (v === undefined ? [] : (Array.isArray(v) ? v : [v]).map((s) => s.trim()).filter((s) => s.length > 0 && s.length <= 500)));
const text = z.string().trim().max(200).optional();

export const EMPTY_TOKEN = '__EMPTY__';
/** SLA status of a finding, from its SLA due date. */
export const SLA_STATUSES = ['PASSED', 'WITHIN_30', 'LATER', 'NO_DATE'] as const;
export type SlaStatus = (typeof SLA_STATUSES)[number];

/** Columns that can be filtered by value (multi-select), keyed by filter name -> SQL column. */
export const VALUE_FILTERS = {
  appName: 'p.app_name',
  pic: 'p.pic',
  department: 'p.department',
  agingStatus: 'p.aging_status',
  slaCisa: 'p.sla_cisa',
  vulnStatus: 'p.vuln_status',
  priorityCisa: 'p.priority_cisa',
  tindakLanjut: 'p.tindak_lanjut',
  status: 'p.status',
  dac: 'p.dac',
} as const;
export type ValueFilterKey = keyof typeof VALUE_FILTERS;

export const filterSchema = z.object({
  q: text,
  ip: list,
  slaStatus: list.transform((v) => v.filter((x): x is SlaStatus => (SLA_STATUSES as readonly string[]).includes(x))),
  firstSeenYear: list.transform((v) => v.map(Number).filter((n) => Number.isInteger(n))),
  ...(Object.fromEntries(Object.keys(VALUE_FILTERS).map((k) => [k, list])) as Record<ValueFilterKey, typeof list>),
});
export type PatchingFilters = z.infer<typeof filterSchema>;

export const FROM_SQL = Prisma.sql`FROM patching_items p`;

export const SLA_DUE_SQL = Prisma.sql`(CASE WHEN p.first_seen IS NULL OR p.sla_cisa IS NULL THEN NULL ELSE DATE_ADD(DATE(p.first_seen), INTERVAL p.sla_cisa DAY) END)`;

/** The sheet formula =IF(ISBLANK(Timeline),"",ABS(Timeline-TODAY())) (§5 Q13, decided 2026-11-25). */
export function countDaysSql(today: Date): Prisma.Sql {
  return Prisma.sql`(CASE WHEN p.timeline IS NULL THEN NULL ELSE ABS(DATEDIFF(p.timeline, ${today})) END)`;
}

export function slaStatusSql(today: Date): Prisma.Sql {
  return Prisma.sql`(CASE
    WHEN ${SLA_DUE_SQL} IS NULL THEN 'NO_DATE'
    WHEN ${SLA_DUE_SQL} < ${today} THEN 'PASSED'
    WHEN ${SLA_DUE_SQL} <= ${addDaysUtc(today, 30)} THEN 'WITHIN_30'
    ELSE 'LATER' END)`;
}

const escapeLike = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

function inList(column: Prisma.Sql, values: (string | number)[]): Prisma.Sql | null {
  if (values.length === 0) return null;
  const real = values.filter((v) => v !== EMPTY_TOKEN);
  const parts: Prisma.Sql[] = [];
  if (real.length) parts.push(Prisma.sql`${column} IN (${Prisma.join(real)})`);
  if (real.length !== values.length) parts.push(Prisma.sql`(${column} IS NULL OR ${column} = '')`);
  return parts.length === 1 ? parts[0] : Prisma.sql`(${Prisma.join(parts, ' OR ')})`;
}

/** Filters; `skip` leaves one filter out (for the summary tiles of that dimension). */
export function buildWhere(f: PatchingFilters, today: Date, opts: { skip?: 'agingStatus' | 'vulnStatus' | 'slaStatus' } = {}): Prisma.Sql {
  const c: (Prisma.Sql | null)[] = [];
  if (f.q) {
    const like = escapeLike(f.q);
    c.push(Prisma.sql`(p.ip_address LIKE ${like} OR p.ip_address_normalized LIKE ${like} OR p.app_name LIKE ${like}
      OR p.plugin_name LIKE ${like} OR p.pic LIKE ${like} OR p.remark LIKE ${like} OR p.solution LIKE ${like})`);
  }
  c.push(inList(Prisma.sql`COALESCE(p.ip_address_normalized, p.ip_address)`, f.ip));
  for (const [key, column] of Object.entries(VALUE_FILTERS) as [ValueFilterKey, string][]) {
    if (key === opts.skip) continue;
    c.push(inList(Prisma.raw(column), f[key]));
  }
  if (f.firstSeenYear.length) c.push(inList(Prisma.sql`YEAR(p.first_seen)`, f.firstSeenYear));
  if (opts.skip !== 'slaStatus' && f.slaStatus.length) c.push(Prisma.sql`${slaStatusSql(today)} IN (${Prisma.join(f.slaStatus)})`);
  const conditions = c.filter((x): x is Prisma.Sql => x !== null);
  return conditions.length ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty;
}

// ---------------------------------------------------------------------------
// Sorting
// ---------------------------------------------------------------------------

const COLUMN_SQL: Record<string, string> = Object.fromEntries(
  PATCHING_STORED_COLUMNS.map((c) => [c.key, `p.${c.key.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)}`]),
);
COLUMN_SQL.ipAddress = 'INET_ATON(p.ip_address_normalized)';
// Long text columns sort by their first characters.
for (const k of ['solution', 'remark', 'note']) COLUMN_SQL[k] = `LEFT(p.${k}, 100)`;

/** Sort expressions; some depend on the day. */
export const SORTS: Record<string, (today: Date) => Prisma.Sql> = {
  ...Object.fromEntries(Object.entries(COLUMN_SQL).map(([k, v]) => [k, () => Prisma.raw(v)])),
  countDays: countDaysSql,
  slaDue: () => SLA_DUE_SQL,
  updatedAt: () => Prisma.sql`p.updated_at`,
};

export const DEFAULT_SORT = 'slaDue';

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
  sort: z.string().optional().transform((v) => (v && v in SORTS ? v : undefined)),
  dir: z.enum(['asc', 'desc']).optional(),
});

export function orderBySql(sort: string | undefined, dir: 'asc' | 'desc' | undefined, today: Date): Prisma.Sql {
  const key = sort ?? DEFAULT_SORT;
  const expr = SORTS[key](today);
  const d = (dir ?? (key === 'updatedAt' ? 'desc' : 'asc')) === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  // NULLs always last, then a stable tie-breaker.
  return Prisma.sql`ORDER BY (${expr}) IS NULL, ${expr} ${d}, INET_ATON(p.ip_address_normalized), p.id ASC`;
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

export function selectSql(today: Date) {
  return Prisma.sql`SELECT p.*, ${countDaysSql(today)} AS count_days, ${SLA_DUE_SQL} AS sla_due, ${slaStatusSql(today)} AS sla_status`;
}

type Row = Record<string, unknown>;
const str = (v: unknown) => (v === null || v === undefined ? null : String(v));
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const date = (v: unknown) => (v instanceof Date ? toIsoDate(v) : null);
/** Wall-clock date-time as stored ("2026-10-29T05:20:17"), without a time zone. */
const dateTime = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 19) : null);

export function mapRow(r: Row) {
  return {
    id: Number(r.id),
    ipAddress: str(r.ip_address),
    ipAddressNormalized: str(r.ip_address_normalized),
    appName: str(r.app_name),
    pluginName: str(r.plugin_name),
    solution: str(r.solution),
    firstSeen: dateTime(r.first_seen),
    firstSeenRaw: str(r.first_seen_raw),
    pic: str(r.pic),
    department: str(r.department),
    agingStatus: str(r.aging_status),
    slaCisa: num(r.sla_cisa),
    vulnStatus: str(r.vuln_status),
    priorityCisa: str(r.priority_cisa),
    tindakLanjut: str(r.tindak_lanjut),
    timeline: date(r.timeline),
    timelineRaw: str(r.timeline_raw),
    countDays: num(r.count_days),
    status: str(r.status),
    dac: str(r.dac),
    remark: str(r.remark),
    note: str(r.note),
    origin: str(r.origin),
    updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : null,
    slaDue: date(r.sla_due),
    slaStatus: str(r.sla_status) as SlaStatus,
  };
}

export type PatchingRow = ReturnType<typeof mapRow>;
