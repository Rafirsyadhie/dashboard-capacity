import { normalizeIpv4 } from '../lib/ip.js';
import { normKey } from '../lib/text.js';

/**
 * Patching (vulnerability assessment): one row per finding. The file has columns A–O (structure of
 * 2026-12-10): ip, appname, pluginName, pluginText, solution, pic, group, vuln_status, firstSeen,
 * agingDays, cve, exploitAvailable, Response SME, Remarks, Validasi Tim VA. The follow-up columns
 * (Tindak Lanjut, Timeline, Status) are filled in the app; a file that has them still imports them.
 * Any other column of a file is only kept as an original value.
 * A finding is a vulnerability (pluginName) found on a host (ip).
 *
 * Computed on the day and never stored (Count Days was removed on 2026-12-11):
 *   SLA due     First Seen + 180 days (SLA CISO, always 180, stored automatically; far right, "app").
 *   Priority and Action status (far right, marked "app"), see the Status list below and
 *               DEFAULT_PATCHING_POINTS below.
 * Aging Days, Exploit Available and the other file values are kept as written.
 */

const LONG = 10_000;

// Headers tidied (ip -> IP Address, appname -> App Name, group -> Group, ...); the file's own
// headers are kept as aliases, so its files import unchanged. `followUp` columns are filled in the
// app and are not in the import template (2026-12-10).
export const PATCHING_COLUMNS = [
  { key: 'ipAddress', header: 'IP Address', type: 'ip', maxLength: 100, aliases: ['ip', 'IP', 'IP_Address', 'Host IP'] },
  { key: 'appName', header: 'App Name', type: 'text', maxLength: 200, aliases: ['appname', 'app_name', 'Application', 'Aplikasi'] },
  { key: 'pluginName', header: 'Plugin Name', type: 'text', maxLength: 500, aliases: ['pluginName', 'plugin_name', 'Plugin', 'Vulnerability'] },
  { key: 'pluginText', header: 'Plugin Text', type: 'longtext', maxLength: LONG, aliases: ['pluginText', 'plugin_text', 'Plugin Output'] },
  { key: 'solution', header: 'Solution', type: 'longtext', maxLength: LONG, aliases: ['solution', 'Solusi'] },
  { key: 'pic', header: 'PIC', type: 'text', maxLength: 150, aliases: ['pic', 'PIC Email'] },
  // Was "Department" (the old sheet's "Dept") until 2026-12-10; those headers still import.
  { key: 'groupName', header: 'Group', type: 'text', maxLength: 100, aliases: ['group', 'group_name', 'Department', 'Dept', 'Dep', 'Departemen'] },
  { key: 'vulnStatus', header: 'Vuln Status', type: 'text', maxLength: 50, aliases: ['vuln_status', 'vulnStatus', 'Vulnerability Status'] },
  { key: 'firstSeen', header: 'First Seen', type: 'datetime', aliases: ['FirstSeen', 'first_seen'] },
  { key: 'agingDays', header: 'Aging Days', type: 'int', aliases: ['agingDays', 'aging_days', 'Aging'] },
  { key: 'cve', header: 'CVE', type: 'longtext', maxLength: LONG, aliases: ['CVEs', 'cve_id'] },
  { key: 'exploitAvailable', header: 'Exploit Available', type: 'text', maxLength: 50, aliases: ['exploitAvailable', 'exploit_available', 'Exploit'] },
  { key: 'responseSme', header: 'Response SME', type: 'longtext', maxLength: LONG, aliases: ['responseSme', 'response_sme', 'SME Response'] },
  { key: 'remark', header: 'Remarks', type: 'longtext', maxLength: LONG, aliases: ['Remark'] },
  { key: 'validasiTimVa', header: 'Validasi Tim VA', type: 'longtext', maxLength: LONG, aliases: ['validasiTimVa', 'validasi_tim_va', 'Validasi VA'] },
  { key: 'tindakLanjut', header: 'Tindak Lanjut', type: 'text', maxLength: 100, aliases: ['TindakLanjut', 'Follow Up', 'Follow-up'], followUp: true },
  { key: 'timeline', header: 'Timeline', type: 'date', aliases: ['Target Date'], followUp: true },
  { key: 'status', header: 'Status', type: 'text', maxLength: 100, followUp: true },
];

export const PATCHING_COLUMN = new Map(PATCHING_COLUMNS.map((c) => [c.key, c]));
/** The columns stored in patching_items: all of them since Count Days, the one computed column, was removed (2026-12-11). */
export const PATCHING_STORED_COLUMNS = PATCHING_COLUMNS;
/** The file's columns A–O: the import template (follow-up columns left out). */
export const PATCHING_FILE_COLUMNS = PATCHING_COLUMNS.filter((c) => !c.followUp);
/** Count Days was removed on 2026-12-11: a file that still has it gets the column suggested as Don't import. */
export const REMOVED_PATCHING_HEADERS = new Set(['Count Days', 'CountDays', 'count_days'].map(normKey));
/** SLA CISO: always 180 days, stored automatically (not a file column since 2026-12-10). */
export const PATCHING_SLA_DAYS = 180;

/**
 * Columns the "Update follow-up" dialog may change: the follow-up, Vuln Status (kept as written, it
 * does not decide Completed), PIC, Remarks, Response SME and Validasi Tim VA (2026-12-10). The other
 * file columns are left to the full Edit form.
 */
export const PATCHING_FOLLOW_UP_KEYS = ['tindakLanjut', 'timeline', 'status', 'vulnStatus', 'pic', 'remark', 'responseSme', 'validasiTimVa', 'progressPercent'];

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

/*
 * Status (column O) -> action status through the Patching Status dropdown list (Settings → Dropdown
 * lists, 2026-12-09; it replaced the fixed words Done / Completed / Not Done): blank = Not started,
 * a choice = what it counts as, a value not in the list = Unmapped. See domain/dropdowns.js.
 */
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
export const DEFAULT_PATCHING_TIMING = { startMonths: 3, finishBufferDays: 30 };
/**
 * Priority CISO is no longer a column (2026-12-10): its points were removed and the others raised,
 * with the same cut-offs, so an SLA-overdue finding with no follow-up is still Critical.
 */
export const DEFAULT_PATCHING_POINTS = {
  phase: { PASSED: 50, URGENT: 30, UPCOMING: 15, PLANNED: 5, NO_DATE: 15 },
  noTindakLanjut: 20,
  timelinePassed: 20,
  startPassedNotStarted: 15,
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
