import { Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  PATCHING_ACTION_STATUSES,
  PATCHING_PRIORITIES,
  PATCHING_STORED_COLUMNS,
} from '../../domain/patching.js';
import { isNotInList, notAChoiceSql, notInListSql, statusSql } from '../../domain/dropdowns.js';
import { patchingScoring } from '../../domain/patching-scoring.js';
import { addDaysUtc, toIsoDate } from '../../lib/dates.js';
import { escapeLike, fieldOrderSql } from '../../lib/sql.js';

/**
 * Patching list queries. Filters are bound parameters (Prisma.sql), never concatenated.
 * Computed on the day: Count Days = |Timeline − today| (the sheet formula) and the SLA due
 * date = First Seen (calendar date) + SLA CISO days (always 180), and the finding's action status and priority
 * (BUSINESS_RULES §7).
 */

const list = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (v === undefined ? [] : (Array.isArray(v) ? v : [v]).map((s) => s.trim()).filter((s) => s.length > 0 && s.length <= 500)));
const text = z.string().trim().max(200).optional();

export const EMPTY_TOKEN = '__EMPTY__';
/**
 * SLA status of a finding (BUSINESS_RULES §7): RESOLVED when Status is Done/Completed (Status alone
 * decides, 2026-11-27; Vuln Status plays no part); otherwise from its SLA due date. One status per finding.
 */
export const SLA_STATUSES = ['PASSED', 'WITHIN_30', 'LATER', 'NO_DATE', 'RESOLVED'];

/**
 * Tabs of the Patching page. SLA overdue and Due in 30 days follow the SLA status, so they leave
 * out Resolved findings (Status Done). Timeline missed (key `overdue`) = Timeline passed, Status
 * not Done. Completed = Status Done, the same findings as Resolved.
 */
export const PATCHING_TABS = ['all', 'overdue', 'slaPassed', 'dueSoon', 'notStarted', 'completed'];
/** Status groups of the dashboard heatmap buttons (2026-12-10); a Status not in the list counts as Not started. */
export const STATUS_GROUPS = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'];

/** Columns that can be filtered by value (multi-select), keyed by filter name -> SQL column. */
export const VALUE_FILTERS = {
  appName: 'p.app_name',
  pic: 'p.pic',
  groupName: 'p.group_name',
  vulnStatus: 'p.vuln_status',
  exploitAvailable: 'p.exploit_available',
  tindakLanjut: 'p.tindak_lanjut',
  status: 'p.status',
};

export const filterSchema = z.object({
  q: text,
  ip: list,
  slaStatus: list.transform((v) => v.filter((x) => SLA_STATUSES.includes(x))),
  firstSeenYear: list.transform((v) => v.map(Number).filter((n) => Number.isInteger(n))),
  /** Month of the SLA due date, "YYYY-MM" (a Patching dashboard heatmap cell, 2026-11-26). */
  slaDueMonth: list.transform((v) => v.filter((x) => /^\d{4}-(0[1-9]|1[0-2])$/.test(x))),
  tab: z.enum(PATCHING_TABS).optional().catch(undefined),
  priority: list.transform((v) => v.filter((x) => PATCHING_PRIORITIES.includes(x))),
  actionStatus: list.transform((v) => v.filter((x) => PATCHING_ACTION_STATUSES.includes(x))),
  statusGroup: list.transform((v) => v.filter((x) => STATUS_GROUPS.includes(x))),
  /** Findings whose Status / Tindak Lanjut is not in the dropdown list (Settings → Dropdown lists, 2026-12-09). */
  notInList: list.transform((v) => v.filter((x) => x in NOT_IN_LIST)),
  ...Object.fromEntries(Object.keys(VALUE_FILTERS).map((k) => [k, list])),
});

/** Columns read through a dropdown list: filter name -> [list, SQL column]. */
const NOT_IN_LIST = { status: ['PATCHING_STATUS', 'p.status'], tindakLanjut: ['PATCHING_TINDAK_LANJUT', 'p.tindak_lanjut'] };

export const FROM_SQL = Prisma.sql`FROM patching_items p`;

/** date + integer = that many days later (PostgreSQL). */
export const SLA_DUE_SQL = Prisma.sql`(CASE WHEN p.first_seen IS NULL THEN NULL ELSE p.first_seen::date + p.sla_ciso END)`;

/** The sheet formula =IF(ISBLANK(Timeline),"",ABS(Timeline-TODAY())) (§5 Q13, decided 2026-11-25). */
export function countDaysSql(today) {
  return Prisma.sql`(CASE WHEN p.timeline IS NULL THEN NULL ELSE ABS(p.timeline - ${today}::date) END)`;
}


/** Status (column O) read through the Patching Status list: blank = NOT_STARTED, a choice = what it counts as, otherwise UNMAPPED. */
export function baseStatusSql() {
  return statusSql('PATCHING_STATUS', Prisma.sql`p.status`);
}

/** Status group (STATUS_GROUPS): blank and values not in the list are Not started. */
export function statusGroupSql() {
  return Prisma.sql`(CASE ${baseStatusSql()} WHEN 'COMPLETED' THEN 'COMPLETED' WHEN 'IN_PROGRESS' THEN 'IN_PROGRESS' ELSE 'NOT_STARTED' END)`;
}

/** Resolved: Status counts as Completed. Only Status decides (2026-11-27); Vuln Status is kept as written and not used. */
export function resolvedSql() {
  return Prisma.sql`(${baseStatusSql()} = 'COMPLETED')`;
}

export function slaStatusSql(today) {
  return Prisma.sql`(CASE
    WHEN ${resolvedSql()} THEN 'RESOLVED'
    WHEN ${SLA_DUE_SQL} IS NULL THEN 'NO_DATE'
    WHEN ${SLA_DUE_SQL} < ${today} THEN 'PASSED'
    WHEN ${SLA_DUE_SQL} <= ${addDaysUtc(today, 30)} THEN 'WITHIN_30'
    ELSE 'LATER' END)`;
}

const timelinePassed = (today) => Prisma.sql`(p.timeline IS NOT NULL AND p.timeline < ${today})`;

/** Timeline missed: the Timeline has passed and Status is not Done, whatever the SLA (the tab and the KPI). */
export function timelineMissedSql(today) {
  return Prisma.sql`(NOT ${resolvedSql()} AND ${timelinePassed(today)})`;
}

const MONTH_DAYS = 30.4375;

/**
 * SLA phase (2026-11-27) by the months since First Seen: Planned, Upcoming, Urgent, then SLA passed
 * once the SLA due has passed. Resolved findings and findings without an SLA due are kept apart.
 */
export function slaPhaseSql(today, scoring = patchingScoring()) {
  const since = Prisma.sql`(${today}::date - p.first_seen::date)`;
  const ph = scoring.phases;
  return Prisma.sql`(CASE
    WHEN ${resolvedSql()} THEN 'RESOLVED'
    WHEN ${SLA_DUE_SQL} IS NULL THEN 'NO_DATE'
    WHEN ${SLA_DUE_SQL} < ${today} THEN 'PASSED'
    WHEN ${since} >= ${ph.urgentFromMonths * MONTH_DAYS} THEN 'URGENT'
    WHEN ${since} >= ${ph.upcomingFromMonths * MONTH_DAYS} THEN 'UPCOMING'
    ELSE 'PLANNED' END)`;
}

/** Suggested start (action timing): First Seen + start months. */
export function suggestedStartSql(scoring = patchingScoring()) {
  return Prisma.sql`(CASE WHEN p.first_seen IS NULL THEN NULL
    ELSE (p.first_seen::date + make_interval(months => ${scoring.timing.startMonths}::int))::date END)`;
}

/** Recommended finish (action timing): the SLA due minus the finish buffer. */
export function recommendedFinishSql(scoring = patchingScoring()) {
  return Prisma.sql`(CASE WHEN ${SLA_DUE_SQL} IS NULL THEN NULL ELSE ${SLA_DUE_SQL} - ${scoring.timing.finishBufferDays}::int END)`;
}

/** Suggested start passed while the work has not started (Status blank or not recognised), SLA not yet passed. */
function startPassedSql(today, scoring) {
  return Prisma.sql`(${baseStatusSql()} IN ('NOT_STARTED', 'UNMAPPED') AND ${SLA_DUE_SQL} >= ${today} AND ${suggestedStartSql(scoring)} < ${today})`;
}

/**
 * Action status shown (§7): Status Done/Completed = Completed (the same findings as Resolved);
 * otherwise SLA overdue when the SLA due has passed; otherwise Timeline missed (code OVERDUE, as on
 * the EOS records) when the Timeline has passed; otherwise the mapped Status. SLA overdue comes
 * first because it is the harder deadline (decided 2026-11-30).
 */
export function actionStatusSql(today) {
  return Prisma.sql`(CASE WHEN ${resolvedSql()} THEN 'COMPLETED'
    WHEN ${SLA_DUE_SQL} IS NOT NULL AND ${SLA_DUE_SQL} < ${today} THEN 'SLA_OVERDUE'
    WHEN ${timelinePassed(today)} THEN 'OVERDUE' ELSE ${baseStatusSql()} END)`;
}

/** Priority score 0–100; 0 for a Resolved finding (Status Done, 2026-11-27). */
export function priorityScoreSql(today, scoring = patchingScoring()) {
  const pts = scoring.points;
  const phase = slaPhaseSql(today, scoring);
  return Prisma.sql`(CASE
    WHEN ${resolvedSql()} THEN 0
    ELSE LEAST(100,
      (CASE ${phase} WHEN 'PASSED' THEN ${pts.phase.PASSED} WHEN 'URGENT' THEN ${pts.phase.URGENT} WHEN 'UPCOMING' THEN ${pts.phase.UPCOMING}
              WHEN 'PLANNED' THEN ${pts.phase.PLANNED} WHEN 'NO_DATE' THEN ${pts.phase.NO_DATE} ELSE 0 END)
      + (CASE WHEN ${notAChoiceSql('PATCHING_TINDAK_LANJUT', Prisma.sql`p.tindak_lanjut`)} THEN ${pts.noTindakLanjut} ELSE 0 END)
      + (CASE WHEN ${timelinePassed(today)} THEN ${pts.timelinePassed} ELSE 0 END)
      + (CASE WHEN ${startPassedSql(today, scoring)} THEN ${pts.startPassedNotStarted} ELSE 0 END)
      + (CASE WHEN ${baseStatusSql()} = 'UNMAPPED' THEN ${pts.unmappedStatus} ELSE 0 END))
    END)`;
}

export function prioritySql(today, scoring = patchingScoring()) {
  const score = priorityScoreSql(today, scoring);
  const c = scoring.cutoffs;
  return Prisma.sql`(CASE WHEN ${score} >= ${c.critical} THEN 'CRITICAL' WHEN ${score} >= ${c.high} THEN 'HIGH' WHEN ${score} >= ${c.medium} THEN 'MEDIUM' ELSE 'LOW' END)`;
}

/** Condition of one tab; null for "all". */
export function tabConditionSql(tab, today) {
  const action = actionStatusSql(today);
  switch (tab) {
    case 'overdue':
      // Timeline missed: every finding whose Timeline has passed, also those whose SLA is overdue.
      return timelineMissedSql(today);
    case 'slaPassed':
      return Prisma.sql`${slaStatusSql(today)} = 'PASSED'`;
    case 'dueSoon':
      return Prisma.sql`${slaStatusSql(today)} = 'WITHIN_30'`;
    case 'notStarted':
      return Prisma.sql`${action} = 'NOT_STARTED'`;
    case 'completed':
      return Prisma.sql`${action} = 'COMPLETED'`;
    default:
      return null;
  }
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

/** Filters; `skip` leaves one filter out (for the summary tiles of that dimension). */
export function buildWhere(f, today, opts = {}) {
  const c = [];
  if (f.q) {
    const like = escapeLike(f.q);
    c.push(Prisma.sql`(p.ip_address ILIKE ${like} OR p.ip_address_normalized ILIKE ${like} OR p.app_name ILIKE ${like}
      OR p.plugin_name ILIKE ${like} OR p.pic ILIKE ${like} OR p.remark ILIKE ${like} OR p.solution ILIKE ${like} OR p.cve ILIKE ${like})`);
  }
  c.push(inList(Prisma.sql`COALESCE(p.ip_address_normalized, p.ip_address)`, f.ip));
  for (const [key, column] of Object.entries(VALUE_FILTERS)) {
    if (key === opts.skip) continue;
    c.push(inList(Prisma.raw(column), f[key]));
  }
  if (f.firstSeenYear.length) c.push(inList(Prisma.sql`EXTRACT(YEAR FROM p.first_seen)::int`, f.firstSeenYear));
  if (f.slaDueMonth.length) c.push(Prisma.sql`to_char(${SLA_DUE_SQL}, 'YYYY-MM') IN (${Prisma.join(f.slaDueMonth)})`);
  if (opts.skip !== 'slaStatus' && f.slaStatus.length) c.push(Prisma.sql`${slaStatusSql(today)} IN (${Prisma.join(f.slaStatus)})`);
  if (f.priority.length) c.push(Prisma.sql`${prioritySql(today)} IN (${Prisma.join(f.priority)})`);
  if (f.actionStatus.length) c.push(Prisma.sql`${actionStatusSql(today)} IN (${Prisma.join(f.actionStatus)})`);
  if (f.statusGroup.length) c.push(Prisma.sql`${statusGroupSql()} IN (${Prisma.join(f.statusGroup)})`);
  if (f.notInList?.length) c.push(Prisma.sql`(${Prisma.join(f.notInList.map((k) => notInListSql(NOT_IN_LIST[k][0], Prisma.raw(NOT_IN_LIST[k][1]))), ' OR ')})`);
  if (f.tab && opts.skip !== 'tab') c.push(tabConditionSql(f.tab, today));
  const conditions = c.filter((x) => x !== null);
  return conditions.length ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty;
}

// ---------------------------------------------------------------------------
// Sorting
// ---------------------------------------------------------------------------

const snake = (key) => key.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
const COLUMN_SQL = Object.fromEntries(PATCHING_STORED_COLUMNS.map((c) => [c.key, `p.${snake(c.key)}`]));
COLUMN_SQL.ipAddress = 'inet_aton(p.ip_address_normalized)';
COLUMN_SQL.progressPercent = 'p.progress_percent';
// Long text columns sort by their first characters.
for (const c of PATCHING_STORED_COLUMNS) if (c.type === 'longtext') COLUMN_SQL[c.key] = `LEFT(p.${snake(c.key)}, 100)`;

/** Sort expressions; some depend on the day. */
export const SORTS = {
  ...Object.fromEntries(Object.entries(COLUMN_SQL).map(([k, v]) => [k, () => Prisma.raw(v)])),
  countDays: countDaysSql,
  slaDue: () => SLA_DUE_SQL,
  priority: priorityScoreSql,
  // Most urgent first when ascending.
  actionStatus: (today) => fieldOrderSql(actionStatusSql(today), ['SLA_OVERDUE', 'OVERDUE', 'UNMAPPED', 'NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']),
  updatedAt: () => Prisma.sql`p.updated_at`,
};

export const DEFAULT_SORT = 'priority';
/** Sorts that start descending (newest / most urgent first). */
export const DESC_FIRST = new Set(['updatedAt', 'priority']);

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
  sort: z.string().optional().transform((v) => (v && v in SORTS ? v : undefined)),
  dir: z.enum(['asc', 'desc']).optional(),
});

export function orderBySql(sort, dir, today) {
  const key = sort ?? DEFAULT_SORT;
  const expr = SORTS[key](today);
  const d = (dir ?? (DESC_FIRST.has(key) ? 'desc' : 'asc')) === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  // NULLs always last, then a stable tie-breaker.
  return Prisma.sql`ORDER BY (${expr}) IS NULL, ${expr} ${d}, inet_aton(p.ip_address_normalized), p.id ASC`;
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

export function selectSql(today) {
  return Prisma.sql`SELECT p.*, ${countDaysSql(today)} AS count_days, ${SLA_DUE_SQL} AS sla_due, ${slaStatusSql(today)} AS sla_status,
    ${slaPhaseSql(today)} AS sla_phase, ${suggestedStartSql()} AS suggested_start, ${recommendedFinishSql()} AS recommended_finish,
    ${priorityScoreSql(today)} AS priority_score, ${prioritySql(today)} AS priority, ${actionStatusSql(today)} AS action_status`;
}

const str = (v) => (v === null || v === undefined ? null : String(v));
const num = (v) => (v === null || v === undefined ? null : Number(v));
const date = (v) => (v instanceof Date ? toIsoDate(v) : null);
/** Wall-clock date-time as stored ("2026-10-29T05:20:17"), without a time zone. */
const dateTime = (v) => (v instanceof Date ? v.toISOString().slice(0, 19) : null);

export function mapRow(r) {
  return {
    id: Number(r.id),
    ipAddress: str(r.ip_address),
    ipAddressNormalized: str(r.ip_address_normalized),
    appName: str(r.app_name),
    pluginName: str(r.plugin_name),
    pluginText: str(r.plugin_text),
    solution: str(r.solution),
    pic: str(r.pic),
    groupName: str(r.group_name),
    vulnStatus: str(r.vuln_status),
    firstSeen: dateTime(r.first_seen),
    firstSeenRaw: str(r.first_seen_raw),
    agingDays: num(r.aging_days),
    cve: str(r.cve),
    exploitAvailable: str(r.exploit_available),
    responseSme: str(r.response_sme),
    remark: str(r.remark),
    validasiTimVa: str(r.validasi_tim_va),
    tindakLanjut: str(r.tindak_lanjut),
    timeline: date(r.timeline),
    timelineRaw: str(r.timeline_raw),
    countDays: num(r.count_days),
    status: str(r.status),
    progressPercent: num(r.progress_percent) ?? 0,
    origin: str(r.origin),
    updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : null,
    slaDue: date(r.sla_due),
    slaStatus: str(r.sla_status),
    slaPhase: str(r.sla_phase),
    suggestedStart: date(r.suggested_start),
    recommendedFinish: date(r.recommended_finish),
    priority: str(r.priority),
    priorityScore: num(r.priority_score) ?? 0,
    actionStatus: str(r.action_status),
    /** Columns holding a value that is not in its dropdown list (shown with a "Not in list" mark). */
    notInList: Object.entries(NOT_IN_LIST).filter(([k, [listKey]]) => isNotInList(listKey, r[k === 'status' ? 'status' : 'tindak_lanjut'])).map(([k]) => k),
  };
}
