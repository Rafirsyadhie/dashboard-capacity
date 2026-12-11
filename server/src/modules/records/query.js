import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { addDaysUtc, addMonthsUtc, quarterLabelOf, todayUtc, toIsoDate } from '../../lib/dates.js';
import { escapeLike, fieldOrderSql } from '../../lib/sql.js';
import { isNotInList, notInListSql } from '../../domain/dropdowns.js';
import { shortHostname } from '../../lib/text.js';

/**
 * Shared server-side filtering for monitoring tables, dashboard aggregates,
 * recommendations, reports and exports. Every filter value is passed as a bound
 * parameter (Prisma.sql), never concatenated into SQL.
 */

export const EMPTY_TOKEN = '__EMPTY__';

const list = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (v === undefined ? [] : (Array.isArray(v) ? v : [v]).map((s) => s.trim()).filter((s) => s.length > 0 && s.length <= 200)));

const intList = list.transform((v) => v.map(Number).filter((n) => Number.isInteger(n)));
const enumList = (values) => list.transform((v) => v.filter((x) => values.includes(x)));
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .transform((v) => (v ? new Date(`${v}T00:00:00.000Z`) : undefined));
const text = z.string().trim().max(200).optional();

export const CATEGORIES = ['OS', 'DB', 'HW'];
export const DISPLAY_STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'PENDING', 'ON_HOLD', 'COMPLETED', 'EOS_OVERDUE', 'OVERDUE', 'REQUIRES_ATTENTION'];
export const PRIORITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
export const PHASES = ['REACHED', 'IMMEDIATE', 'MEDIUM_TERM', 'LONG_TERM', 'MONITOR', 'NO_DATE', 'COMPLETED'];
export const MITIGATIONS = ['UPGRADE', 'MANAGE', 'TERMINATE', 'UNDECIDED'];
/** Tabs of the EOS monitoring pages, applied to the primary follow-up (EOS overdue added 2026-12-11). */
export const RECORD_TABS = ['all', 'eosOverdue', 'overdue', 'attention', 'onTrack', 'dueSoon', 'completed'];
/** The five action states of a record (client/src/lib/progress.js): every record is in exactly one. */
export const RECORD_STATES = ['completed', 'onTrack', 'attention', 'overdue', 'eosOverdue'];
/** "EOS due" groups of the summary card (decided 2026-12-02, like Patching's SLA due). They never overlap. */
export const EOS_DUE = ['PASSED', 'WITHIN_6', 'LATER', 'NO_DATE', 'COMPLETED'];
/**
 * Status groups of the dashboard heatmap buttons (2026-12-10), from the stored Summary Status: In progress
 * also covers Pending and On hold; Not started also covers blank, no follow-up and values not in the list.
 */
export const STATUS_GROUPS = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'];

export const filterSchema = z.object({
  category: enumList(CATEGORIES),
  q: text,
  assetName: text,
  ipAddress: text,
  serialNumber: text,
  dbName: text,
  application: intList,
  criticality: list,
  supportGroup: list,
  pic: list,
  serverLocation: list,
  environment: list,
  systemEnvironment: list,
  networkType: list,
  eosYear: intList,
  eosQuarter: intList,
  eosFrom: isoDate,
  eosTo: isoDate,
  kategoriNotaTahun: list,
  eosNearStatus: list,
  mitigationType: enumList(MITIGATIONS),
  /** Records with a follow-up whose Tindak Lanjut / Summary Status is not in the dropdown list (2026-12-09). */
  notInList: list.transform((v) => v.filter((x) => x in NOT_IN_LIST)),
  actionStatus: enumList(DISPLAY_STATUSES),
  escalationTrigger: list,
  priority: enumList(PRIORITIES),
  phase: enumList(PHASES),
  eosDue: enumList(EOS_DUE),
  statusGroup: enumList(STATUS_GROUPS),
  osName: list,
  osVersion: list,
  osNormalized: list,
  eosAction: list,
  dbTechnology: list,
  dbVersion: list,
  hardwareVendor: list,
  hardwareModel: list,
  /** Tab of the EOS monitoring pages; "all" or absent = no condition. */
  tab: z.enum(RECORD_TABS).optional().catch(undefined),
  /** "true" = only records whose follow-up is not completed. */
  open: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
});

/** Follow-up columns read through a dropdown list: filter name -> [list, column of eos_actions]. */
const NOT_IN_LIST = { tindakLanjut: ['EOS_TINDAK_LANJUT', 'tindak_lanjut_raw'], summaryStatus: ['EOS_STATUS', 'source_status'] };

export const FROM_SQL = Prisma.sql`
  FROM eos_records r
  JOIN infrastructure_assets a ON a.id = r.asset_id
  LEFT JOIN applications app ON app.id = r.application_id
  LEFT JOIN os_details od ON od.eos_record_id = r.id
  LEFT JOIN database_details dd ON dd.eos_record_id = r.id
  LEFT JOIN eos_actions pa ON pa.eos_record_id = r.id AND pa.is_primary
  LEFT JOIN eos_recommendations rec ON rec.eos_record_id = r.id`;

/**
 * Follow-up display status. EOS overdue (EOS date passed, added 2026-12-11 like Patching's SLA overdue),
 * Target date missed (code OVERDUE, Timeline passed) and "requires attention" are derived here at
 * query time and never written back, so a passed date cannot change a stored status (and nothing
 * is ever auto-completed). Order: Completed, EOS overdue, Target date missed, Requires attention, the stored status.
 */
export function displayStatusSql(today, alias = 'pa') {
  const t = Prisma.raw(alias);
  return Prisma.sql`(CASE
    WHEN ${t}.status = 'COMPLETED' THEN 'COMPLETED'
    WHEN r.eos_date IS NOT NULL AND r.eos_date < ${today} THEN 'EOS_OVERDUE'
    WHEN ${t}.target_date IS NOT NULL AND ${t}.target_date < ${today} THEN 'OVERDUE'
    WHEN ${t}.id IS NULL OR ${t}.status = 'UNMAPPED' OR ${t}.mitigation_type = 'UNDECIDED' OR ${t}.target_date IS NULL THEN 'REQUIRES_ATTENTION'
    ELSE ${t}.status::text END)`;
}

/** Condition of one tab, on the record's primary follow-up. */
export function tabConditionSql(tab, today) {
  const status = displayStatusSql(today);
  switch (tab) {
    case 'eosOverdue':
      return Prisma.sql`${status} = 'EOS_OVERDUE'`;
    // Every open follow-up whose target date has passed, also those whose EOS is overdue (like Patching).
    case 'overdue':
      return Prisma.sql`(pa.status <> 'COMPLETED' AND pa.target_date < ${today})`;
    case 'attention':
      return Prisma.sql`${status} = 'REQUIRES_ATTENTION'`;
    // In progress, pending, on hold or not started, target date not passed (the dashboard's "On track").
    case 'onTrack':
      return Prisma.sql`${status} IN ('IN_PROGRESS', 'PENDING', 'ON_HOLD', 'NOT_STARTED')`;
    case 'dueSoon':
      return Prisma.sql`(pa.status <> 'COMPLETED' AND pa.target_date BETWEEN ${today} AND ${addDaysUtc(today, 30)})`;
    case 'completed':
      return Prisma.sql`pa.status = 'COMPLETED'`;
    default:
      return null;
  }
}

/** Condition of one action state (RECORD_STATES): the Action status card, whose parts add up to 100%. */
export function stateConditionSql(state, today) {
  const status = displayStatusSql(today);
  switch (state) {
    case 'eosOverdue':
      return Prisma.sql`${status} = 'EOS_OVERDUE'`;
    case 'overdue':
      return Prisma.sql`${status} = 'OVERDUE'`;
    default:
      return tabConditionSql(state, today);
  }
}

/** Status group of a record's primary follow-up (STATUS_GROUPS). */
export function statusGroupSql(alias = 'pa') {
  const t = Prisma.raw(alias);
  return Prisma.sql`(CASE WHEN ${t}.status = 'COMPLETED' THEN 'COMPLETED'
    WHEN ${t}.status IN ('IN_PROGRESS', 'PENDING', 'ON_HOLD') THEN 'IN_PROGRESS' ELSE 'NOT_STARTED' END)`;
}

/**
 * EOS due of a record: Completed when its follow-up is completed, otherwise by EOS date
 * (passed, within 6 months, later, none).
 */
export function eosDueSql(today) {
  return Prisma.sql`(CASE
    WHEN pa.status = 'COMPLETED' THEN 'COMPLETED'
    WHEN r.eos_date IS NULL THEN 'NO_DATE'
    WHEN r.eos_date < ${today} THEN 'PASSED'
    WHEN r.eos_date <= ${addMonthsUtc(today, 6)} THEN 'WITHIN_6'
    ELSE 'LATER' END)`;
}

/**
 * `column` is one of `values` (EMPTY_TOKEN = blank). Compared as text, so it works the same for
 * text, enum and number columns (filter values arrive as text).
 */
export function inList(column, values) {
  if (values.length === 0) return null;
  const real = values.filter((v) => v !== EMPTY_TOKEN).map(String);
  const parts = [];
  if (real.length) parts.push(Prisma.sql`(${column})::text IN (${Prisma.join(real)})`);
  if (real.length !== values.length) parts.push(Prisma.sql`(${column} IS NULL OR (${column})::text = '')`);
  return parts.length === 1 ? parts[0] : Prisma.sql`(${Prisma.join(parts, ' OR ')})`;
}

export function buildWhere(f, today = todayUtc()) {
  const c = [];
  c.push(inList(Prisma.sql`r.category`, f.category));
  if (f.notInList?.length) {
    const any = f.notInList.map((k) => notInListSql(NOT_IN_LIST[k][0], Prisma.raw(`x.${NOT_IN_LIST[k][1]}`)));
    c.push(Prisma.sql`EXISTS (SELECT 1 FROM eos_actions x WHERE x.eos_record_id = r.id AND x.deleted_at IS NULL AND (${Prisma.join(any, ' OR ')}))`);
  }
  // ILIKE: searches ignore case, as they did on MySQL.
  if (f.q) {
    const like = escapeLike(f.q);
    c.push(Prisma.sql`(a.asset_name ILIKE ${like} OR a.ip_address ILIKE ${like} OR a.ip_address_normalized ILIKE ${like}
      OR r.serial_number ILIKE ${like} OR dd.db_name ILIKE ${like} OR app.name ILIKE ${like} OR od.os_normalized ILIKE ${like}
      OR r.pic ILIKE ${like} OR r.hardware_model ILIKE ${like})`);
  }
  if (f.assetName) c.push(Prisma.sql`a.asset_name ILIKE ${escapeLike(f.assetName)}`);
  if (f.ipAddress) {
    const like = escapeLike(f.ipAddress);
    c.push(Prisma.sql`(a.ip_address ILIKE ${like} OR a.ip_address_normalized ILIKE ${like})`);
  }
  if (f.serialNumber) c.push(Prisma.sql`r.serial_number ILIKE ${escapeLike(f.serialNumber)}`);
  if (f.dbName) c.push(Prisma.sql`dd.db_name ILIKE ${escapeLike(f.dbName)}`);

  c.push(inList(Prisma.sql`r.application_id`, f.application));
  c.push(inList(Prisma.sql`r.criticality`, f.criticality));
  c.push(inList(Prisma.sql`r.support_group`, f.supportGroup));
  c.push(inList(Prisma.sql`r.pic`, f.pic));
  c.push(inList(Prisma.sql`r.server_location`, f.serverLocation));
  c.push(inList(Prisma.sql`r.environment`, f.environment));
  c.push(inList(Prisma.sql`r.system_environment`, f.systemEnvironment));
  c.push(inList(Prisma.sql`r.network_type`, f.networkType));
  c.push(inList(Prisma.sql`r.eos_year`, f.eosYear));
  c.push(inList(Prisma.sql`r.eos_quarter`, f.eosQuarter));
  if (f.eosFrom) c.push(Prisma.sql`r.eos_date >= ${f.eosFrom}`);
  if (f.eosTo) c.push(Prisma.sql`r.eos_date <= ${f.eosTo}`);
  c.push(inList(Prisma.sql`r.kategori_nota_tahun`, f.kategoriNotaTahun));
  c.push(inList(Prisma.sql`r.eos_near_status`, f.eosNearStatus));
  c.push(inList(Prisma.sql`pa.mitigation_type`, f.mitigationType));
  if (f.actionStatus.length) c.push(Prisma.sql`${displayStatusSql(today)} IN (${Prisma.join(f.actionStatus)})`);
  c.push(inList(Prisma.sql`pa.escalation_trigger`, f.escalationTrigger));
  c.push(inList(Prisma.sql`rec.priority`, f.priority));
  c.push(inList(Prisma.sql`rec.phase`, f.phase));
  if (f.eosDue.length) c.push(Prisma.sql`${eosDueSql(today)} IN (${Prisma.join(f.eosDue)})`);
  if (f.statusGroup.length) c.push(Prisma.sql`${statusGroupSql()} IN (${Prisma.join(f.statusGroup)})`);
  c.push(inList(Prisma.sql`od.os_name`, f.osName));
  c.push(inList(Prisma.sql`od.os_version`, f.osVersion));
  c.push(inList(Prisma.sql`od.os_normalized`, f.osNormalized));
  c.push(inList(Prisma.sql`od.eos_action`, f.eosAction));
  c.push(inList(Prisma.sql`dd.db_technology`, f.dbTechnology));
  c.push(inList(Prisma.sql`dd.db_version`, f.dbVersion));
  c.push(inList(Prisma.sql`r.hardware_vendor`, f.hardwareVendor));
  c.push(inList(Prisma.sql`r.hardware_model`, f.hardwareModel));
  if (f.open) c.push(Prisma.sql`(pa.status IS NULL OR pa.status <> 'COMPLETED')`);
  if (f.tab) c.push(tabConditionSql(f.tab, today));

  const conditions = c.filter((x) => x !== null);
  return conditions.length ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty;
}

// ---------------------------------------------------------------------------
// List query
// ---------------------------------------------------------------------------

export const SORTS = {
  assetName: () => Prisma.sql`a.asset_name`,
  ipAddress: () => Prisma.sql`inet_aton(a.ip_address_normalized)`,
  application: () => Prisma.sql`app.name`,
  criticality: () => fieldOrderSql(Prisma.sql`r.criticality`, ['Critical', 'Moderate', 'Non Critical']),
  supportGroup: () => Prisma.sql`r.support_group`,
  pic: () => Prisma.sql`r.pic`,
  serverLocation: () => Prisma.sql`r.server_location`,
  eosDate: () => Prisma.sql`r.eos_date`,
  osNormalized: () => Prisma.sql`od.os_normalized`,
  osName: () => Prisma.sql`od.os_name`,
  osVersion: () => Prisma.sql`od.os_version`,
  dbName: () => Prisma.sql`dd.db_name`,
  hardwareVendor: () => Prisma.sql`r.hardware_vendor`,
  hardwareModel: () => Prisma.sql`r.hardware_model`,
  serialNumber: () => Prisma.sql`r.serial_number`,
  mitigationType: () => Prisma.sql`pa.mitigation_type`,
  targetDate: () => Prisma.sql`pa.target_date`,
  actionStatus: (today) => displayStatusSql(today),
  priority: () => Prisma.sql`rec.score`,
  updatedAt: () => Prisma.sql`r.updated_at`,
  systemEnvironment: () => Prisma.sql`r.system_environment`,
  environment: () => Prisma.sql`r.environment`,
  networkType: () => Prisma.sql`r.network_type`,
  tahunEos: () => Prisma.sql`r.tahun_eos`,
  kategoriNotaTahun: () => Prisma.sql`r.kategori_nota_tahun`,
  eosNearStatus: () => Prisma.sql`r.eos_near_status`,
  eosAction: () => Prisma.sql`od.eos_action`,
  escalationTrigger: () => Prisma.sql`pa.escalation_trigger`,
  sourceStatus: () => Prisma.sql`pa.source_status`,
};

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
  sort: z.string().optional().transform((v) => (v && v in SORTS ? v : 'priority')),
  dir: z.enum(['asc', 'desc']).optional(),
});

export function selectListSql(today) {
  return Prisma.sql`SELECT
    r.id, r.category, a.id AS asset_id, a.asset_name, a.ip_address, a.ip_address_normalized,
    app.name AS application, r.criticality, r.support_group, r.pic, r.server_location, r.environment,
    r.system_environment, r.hardware_vendor, r.hardware_model, r.serial_number, r.network_type,
    r.eos_date, r.eos_year, r.eos_quarter, r.tahun_eos, r.kategori_nota_tahun, r.eos_near_status,
    (r.eos_date - ${today}::date) AS days_to_eos,
    od.os_normalized, od.os_name, od.os_version, od.eos_action,
    od.eos_action_target_date, od.eos_remarks,
    dd.db_name, dd.db_technology, dd.db_version,
    pa.id AS action_id, pa.mitigation_type, pa.tindak_lanjut_raw, pa.target_date, pa.status AS action_status,
    pa.source_status, pa.escalation_trigger, pa.waktu_pelaporan_tindak_lanjut, pa.progress_percent, pa.remark,
    ${displayStatusSql(today)} AS display_status,
    rec.priority, rec.score, rec.phase, rec.recommended_action, rec.next_step, rec.suggested_start_date,
    rec.recommended_target_date, rec.is_overdue, rec.has_action_plan, rec.reasons,
    r.updated_at`;
}

export function orderBySql(sort, dir, today) {
  const expr = SORTS[sort](today);
  const direction = dir ?? (sort === 'priority' || sort === 'updatedAt' ? 'desc' : 'asc');
  const d = direction === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  // NULLs always last, then a stable tie-breaker.
  const tie = sort === 'priority' ? Prisma.sql`, r.eos_date ASC` : Prisma.empty;
  return Prisma.sql`ORDER BY (${expr}) IS NULL, ${expr} ${d}${tie}, r.id ${d}`;
}

const num = (v) => (v === null || v === undefined ? null : Number(v));
const date = (v) => (v instanceof Date ? toIsoDate(v) : null);
const bool = (v) => v === true || v === 1 || v === BigInt(1);
const str = (v) => (v === null || v === undefined ? null : String(v));
/** Wall-clock date-time as the workbook shows it: 2026-12-18 14:00:00.000 */
const dateTime = (v) => (v instanceof Date ? v.toISOString().replace('T', ' ').slice(0, 23) : null);

/** Values keyed by field catalog key, as shown in the workbook layout (domain/sheet-layout.js). */
function sheetValues(r) {
  return {
    assetName: str(r.asset_name),
    ipAddress: str(r.ip_address),
    ipAddressNormalized: str(r.ip_address_normalized),
    hostname: shortHostname(str(r.asset_name)),
    ipDisplay: str(r.ip_address_normalized ?? r.ip_address),
    systemEnvironment: str(r.system_environment),
    application: str(r.application),
    criticality: str(r.criticality),
    supportGroup: str(r.support_group),
    pic: str(r.pic),
    osNormalized: str(r.os_normalized),
    osName: str(r.os_name),
    osVersion: str(r.os_version),
    eosDate: date(r.eos_date),
    // Workbook formulas (decided 2026-11-25): the quarter of EOS OS Date and of Timeline.
    qEoes: quarterLabelOf(r.eos_date instanceof Date ? r.eos_date : null),
    qPenyelesaian: quarterLabelOf(r.target_date instanceof Date ? r.target_date : null),
    tahunEos: str(r.tahun_eos),
    kategoriNotaTahun: str(r.kategori_nota_tahun),
    eosNearStatus: str(r.eos_near_status),
    serialNumber: str(r.serial_number),
    environment: str(r.environment),
    hardwareVendor: str(r.hardware_vendor),
    hardwareModel: str(r.hardware_model),
    serverLocation: str(r.server_location),
    networkType: str(r.network_type),
    eosAction: str(r.eos_action),
    eosActionTargetDate: dateTime(r.eos_action_target_date),
    eosRemarks: str(r.eos_remarks),
    tindakLanjut: str(r.tindak_lanjut_raw),
    timeline: date(r.target_date),
    remark: str(r.remark),
    escalationTrigger: str(r.escalation_trigger),
    waktuPelaporanTindakLanjut: str(r.waktu_pelaporan_tindak_lanjut),
    summaryStatus: str(r.source_status),
    dbName: str(r.db_name),
  };
}

export function mapListRow(r) {
  return {
    id: Number(r.id),
    category: r.category,
    assetId: Number(r.asset_id),
    assetName: r.asset_name,
    ipAddress: r.ip_address,
    ipAddressNormalized: r.ip_address_normalized,
    application: r.application,
    criticality: r.criticality,
    supportGroup: r.support_group,
    pic: r.pic,
    serverLocation: r.server_location,
    environment: r.environment,
    systemEnvironment: r.system_environment,
    hardwareVendor: r.hardware_vendor,
    hardwareModel: r.hardware_model,
    serialNumber: r.serial_number,
    networkType: r.network_type,
    eosDate: date(r.eos_date),
    eosYear: num(r.eos_year),
    eosQuarter: num(r.eos_quarter),
    tahunEos: r.tahun_eos,
    kategoriNotaTahun: r.kategori_nota_tahun,
    eosNearStatus: r.eos_near_status,
    daysToEos: num(r.days_to_eos),
    osNormalized: r.os_normalized,
    osName: r.os_name,
    osVersion: r.os_version,
    eosAction: r.eos_action,
    dbName: r.db_name,
    dbTechnology: r.db_technology,
    dbVersion: r.db_version,
    actionId: num(r.action_id),
    mitigationType: r.mitigation_type,
    tindakLanjutRaw: r.tindak_lanjut_raw,
    targetDate: date(r.target_date),
    actionStatus: r.action_status,
    sourceStatus: r.source_status,
    escalationTrigger: r.escalation_trigger,
    waktuPelaporanTindakLanjut: r.waktu_pelaporan_tindak_lanjut,
    progressPercent: num(r.progress_percent),
    remark: r.remark,
    displayStatus: r.display_status,
    priority: r.priority,
    score: num(r.score),
    phase: r.phase,
    recommendedAction: r.recommended_action,
    nextStep: r.next_step,
    suggestedStartDate: date(r.suggested_start_date),
    recommendedTargetDate: date(r.recommended_target_date),
    isOverdue: bool(r.is_overdue),
    hasActionPlan: bool(r.has_action_plan),
    reasons: typeof r.reasons === 'string' ? r.reasons.split('\n') : [],
    updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : null,
    sheet: sheetValues(r),
    /** Sheet columns holding a value that is not in its dropdown list (shown with a "Not in list" mark). */
    notInList: [
      ...(isNotInList('EOS_TINDAK_LANJUT', r.tindak_lanjut_raw) ? ['tindakLanjut'] : []),
      ...(isNotInList('EOS_STATUS', r.source_status) ? ['summaryStatus'] : []),
    ],
  };
}
