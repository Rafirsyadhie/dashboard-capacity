import { normalizeIpv4 } from '../lib/ip.js';
import { normKey } from '../lib/text.js';

/**
 * Patching (vulnerability assessment): one row per finding, with the columns of the patching
 * sheet (reference-data/patching, columns A–R) and their headers as written in the sheet. Column G is shown as
 * "Department" (the sheet's "Dept", decided 2026-11-24); the sheet's Column2 and Column3 are
 * not imported (decided 2026-11-24): their cells are only kept as original values.
 * A finding is a vulnerability (pluginName) found on a host (ip).
 *
 * Computed on the day and never stored:
 *   Count Days  the sheet formula =IF(ISBLANK(Timeline),"",ABS(Timeline-TODAY())) (decided
 *               2026-11-25, §5 Q13); stays in its sheet position (column N).
 *   SLA due     First Seen + SLA CISO days (shown at the far right, marked "app").
 *   Priority and Action status (far right, marked "app"), see PATCHING_STATUS_MAP and
 *               PATCHING_PRIORITY_POINTS below.
 * Aging Status and the other sheet values are kept as written.
 */

const LONG = 10_000;

// Headers tidied 2026-11-30 (ip -> IP Address, appname -> App Name, sla_ciso -> SLA CISO, ...); the
// patching sheet's own headers are kept as aliases, so its files still import unchanged.
export const PATCHING_COLUMNS = [
  { key: 'ipAddress', header: 'IP Address', type: 'ip', maxLength: 100, aliases: ['ip', 'IP', 'IP_Address', 'Host IP'] },
  { key: 'appName', header: 'App Name', type: 'text', maxLength: 200, aliases: ['appname', 'app_name', 'Application', 'Aplikasi'] },
  { key: 'pluginName', header: 'Plugin Name', type: 'text', maxLength: 500, aliases: ['pluginName', 'plugin_name', 'Plugin', 'Vulnerability'] },
  { key: 'solution', header: 'Solution', type: 'longtext', maxLength: LONG, aliases: ['solution', 'Solusi'] },
  { key: 'firstSeen', header: 'First Seen', type: 'datetime', aliases: ['FirstSeen', 'first_seen'] },
  { key: 'pic', header: 'PIC', type: 'text', maxLength: 150, aliases: ['pic', 'PIC Email'] },
  { key: 'department', header: 'Department', type: 'text', maxLength: 100, aliases: ['Dept', 'Dep', 'Departemen'] },
  { key: 'agingStatus', header: 'Aging Status', type: 'text', maxLength: 50, aliases: ['agingStatus', 'aging_status', 'Aging'] },
  // The original patching sheet misspells CISO as "cisa" (sla_cisa, priority_cisa); those headers still import.
  { key: 'slaCiso', header: 'SLA CISO', type: 'int', aliases: ['sla_ciso', 'slaCiso', 'SLA', 'sla_cisa', 'SLA CISA', 'slaCisa'] },
  { key: 'vulnStatus', header: 'Vuln Status', type: 'text', maxLength: 50, aliases: ['vuln_status', 'vulnStatus', 'Vulnerability Status'] },
  { key: 'priorityCiso', header: 'Priority CISO', type: 'text', maxLength: 100, aliases: ['priority_ciso', 'priorityCiso', 'Priority', 'priority_cisa', 'Priority CISA', 'priorityCisa'] },
  { key: 'tindakLanjut', header: 'Tindak Lanjut', type: 'text', maxLength: 100, aliases: ['TindakLanjut', 'Follow Up', 'Follow-up'] },
  { key: 'timeline', header: 'Timeline', type: 'date', aliases: ['Target Date'] },
  { key: 'countDays', header: 'Count Days', type: 'int', aliases: ['CountDays', 'count_days'], computed: true },
  { key: 'status', header: 'Status', type: 'text', maxLength: 100 },
  { key: 'dac', header: 'DAC', type: 'text', maxLength: 100 },
  { key: 'remark', header: 'Remark', type: 'longtext', maxLength: LONG, aliases: ['Remarks'] },
  { key: 'note', header: 'Note', type: 'longtext', maxLength: LONG, aliases: ['Notes', 'Catatan'] },
];

export const PATCHING_COLUMN = new Map(PATCHING_COLUMNS.map((c) => [c.key, c]));
/** The columns stored in patching_items (everything except the computed ones). */
export const PATCHING_STORED_COLUMNS = PATCHING_COLUMNS.filter((c) => !c.computed);

/**
 * Columns the "Update follow-up" dialog may change. Vuln Status is the one scanner column in it
 * (added 2026-11-26; kept as written, it does not decide Completed); the other scanner columns and Department
 * are left to the full Edit form; Count Days is computed.
 */
export const PATCHING_FOLLOW_UP_KEYS = ['tindakLanjut', 'timeline', 'status', 'vulnStatus', 'dac', 'pic', 'remark', 'note', 'progressPercent'];

/**
 * Progress (%) of a finding (added 2026-11-25): not a sheet column. Status becoming Done sets it
 * to 100. Taken out of the screens and exports on 2026-11-30 (Status is only Done / Not Done, so a
 * percentage added little); the stored value and the API field stay, and old history still shows it.
 */
export const PATCHING_PROGRESS = { key: 'progressPercent', header: 'Progress' };

/** Name of a stored field in the change history: its column, except Timeline (2026-12-09). */
export function patchingFieldLabel(key) {
  if (key === 'timeline') return 'Target completion date';
  return key === PATCHING_PROGRESS.key ? PATCHING_PROGRESS.header : (PATCHING_COLUMN.get(key)?.header ?? key);
}

/** Columns that keep the original cell text next to the parsed date. */
export const RAW_OF = { firstSeen: 'firstSeenRaw', timeline: 'timelineRaw' };

/** The columns the app adds (far right of the table and exports). */
export const PATCHING_APP_COLUMNS = { slaDue: 'SLA due', priority: 'Priority', actionStatus: 'Action status' };

/*
 * Action status and Priority of a finding (added 2026-11-25, BUSINESS_RULES §7). Both are
 * computed on the day from the finding's own columns and never stored; Patching is not linked
 * to the EOS records, so nothing is taken from them.
 */

/** Status (column O) -> action status; compared case-insensitively and trimmed. Blank = Not started; anything else = Unmapped. */
export const PATCHING_STATUS_MAP = {
  COMPLETED: ['done', 'completed'],
  // "Not Done" = not finished yet (the project owner, 2026-11-25).
  IN_PROGRESS: ['not done'],
};
/** True when a Status value maps to Completed. */
export function isDoneStatus(status) {
  return typeof status === 'string' && PATCHING_STATUS_MAP.COMPLETED.includes(status.trim().toLowerCase());
}
/**
 * Action statuses shown for a finding (§7): Completed = Status Done/Completed (Status alone
 * decides; Vuln Status plays no part); otherwise SLA overdue when the SLA due has passed, then
 * Target date missed (code OVERDUE) when the target completion date (Timeline) has passed, else the mapped Status. SLA overdue
 * comes first (decided 2026-11-30).
 */
export const PATCHING_ACTION_STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'SLA_OVERDUE', 'OVERDUE', 'COMPLETED', 'UNMAPPED'];

/**
 * SLA phase of an open finding by the months since First Seen (decided 2026-11-27; SLA CISO is always
 * 180 days, so the SLA due is about 6 months after First Seen): Planned, then Upcoming from
 * `upcomingFromMonths`, then Urgent from `urgentFromMonths`, then SLA passed after the SLA due.
 */
export const PATCHING_SLA_PHASES = ['PASSED', 'URGENT', 'UPCOMING', 'PLANNED', 'NO_DATE', 'RESOLVED'];
export const PATCHING_SLA_PHASE_LABEL = {
  PASSED: 'SLA overdue',
  URGENT: 'Urgent',
  UPCOMING: 'Upcoming',
  PLANNED: 'Planned',
  NO_DATE: 'No SLA date',
  RESOLVED: 'Completed',
};

/** Length of the SLA in months (SLA CISO 180 days); the phases must start before it ends. */
export const PATCHING_SLA_MONTHS = 180 / 30.4375;

/**
 * Defaults (placeholders for the team to adjust); the values in use are set in
 * Settings → Recommendations → Patching (domain/patching-scoring.js).
 */
export const DEFAULT_PATCHING_PHASES = { upcomingFromMonths: 3, urgentFromMonths: 5 };
export const DEFAULT_PATCHING_TIMING = { startMonths: 3, criticalEarlierMonths: 1, finishBufferDays: 30 };
export const DEFAULT_PATCHING_POINTS = {
  phase: { PASSED: 35, URGENT: 20, UPCOMING: 10, PLANNED: 5, NO_DATE: 10 },
  ciso: { critical: 30, high: 30, medium: 15, low: 5, other: 10 },
  noTindakLanjut: 15,
  timelinePassed: 15,
  startPassedNotStarted: 10,
  unmappedStatus: 5,
};
/** Same as the EOS defaults; a Resolved finding (Status Done) is always Low (score 0). */
export const DEFAULT_PATCHING_CUTOFFS = { critical: 70, high: 45, medium: 25 };
export const PATCHING_PRIORITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
export const PATCHING_PRIORITY_LABEL = { CRITICAL: 'Critical', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };
export const PATCHING_ACTION_STATUS_LABEL = {
  NOT_STARTED: 'Not started',
  IN_PROGRESS: 'In progress',
  SLA_OVERDUE: 'SLA overdue',
  OVERDUE: 'Target date missed',
  COMPLETED: 'Completed',
  UNMAPPED: 'Unmapped status',
};

export const PATCHING_LAYOUT = [
  ...PATCHING_COLUMNS.map((c) => ({ id: c.key, header: c.header, type: c.type, sortKey: c.key })),
  { id: 'slaDue', header: PATCHING_APP_COLUMNS.slaDue, type: 'sla', sortKey: 'slaDue', app: true },
  { id: 'priority', header: PATCHING_APP_COLUMNS.priority, type: 'priority', sortKey: 'priority', app: true },
  { id: 'actionStatus', header: PATCHING_APP_COLUMNS.actionStatus, type: 'actionStatus', sortKey: 'actionStatus', app: true },
];

/**
 * Header -> column key; unknown headers map to null. When two headers match the same column,
 * the one written exactly like the sheet header wins, otherwise the first one; the loser is
 * flagged `duplicate` (its cells are still kept as original values).
 */
export function mapPatchingHeaders(headers) {
  const index = new Map();
  for (const c of PATCHING_COLUMNS) for (const n of [c.header, ...(c.aliases ?? [])]) if (!index.has(normKey(n))) index.set(normKey(n), c.key);
  const candidates = headers.map(({ columnIndex, header }) => ({ columnIndex, header, key: header.trim() ? (index.get(normKey(header)) ?? null) : null }));
  const isCanonical = (c) => !!c.key && normKey(c.header) === normKey(PATCHING_COLUMN.get(c.key).header);
  const winner = new Map();
  for (const c of candidates) {
    if (!c.key) continue;
    const current = winner.get(c.key);
    if (!current || (isCanonical(c) && !isCanonical(current))) winner.set(c.key, c);
  }
  return candidates.map((c) => (c.key && winner.get(c.key) !== c ? { columnIndex: c.columnIndex, header: c.header, key: null, duplicate: true } : c));
}

/** Duplicate detection: one finding per IP Address + Plugin Name. */
export function patchingKey(v) {
  const ip = (v.ipAddressNormalized ?? normalizeIpv4(v.ipAddress).normalized ?? v.ipAddress ?? '').trim().toLowerCase();
  const plugin = (v.pluginName ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!ip && !plugin) return null;
  return `ip:${ip}|p:${plugin}`.slice(0, 600);
}
