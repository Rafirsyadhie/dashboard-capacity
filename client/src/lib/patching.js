import { PATCHING_STATUS_LABEL, PRIORITY_LABEL, STATUS_GROUP_LABEL } from './format';

/**
 * The patching file's columns A–O (structure of 2026-12-10), then the follow-up columns filled in the
 * app (`followUp`) and Count Days (computed). SLA CISO is always 180 days and is not shown.
 */
export const PATCHING_FIELDS = [
  { key: 'ipAddress', header: 'IP Address', type: 'ip', maxLength: 100 },
  { key: 'appName', header: 'App Name', type: 'text', maxLength: 200 },
  { key: 'pluginName', header: 'Plugin Name', type: 'text', maxLength: 500 },
  { key: 'pluginText', header: 'Plugin Text', type: 'longtext', maxLength: 10_000 },
  { key: 'solution', header: 'Solution', type: 'longtext', maxLength: 10_000 },
  { key: 'pic', header: 'PIC', type: 'text', maxLength: 150 },
  { key: 'groupName', header: 'Group', type: 'text', maxLength: 100 },
  { key: 'vulnStatus', header: 'Vuln Status', type: 'text', maxLength: 50 },
  { key: 'firstSeen', header: 'First Seen', type: 'datetime' },
  { key: 'agingDays', header: 'Aging Days', type: 'int' },
  { key: 'cve', header: 'CVE', type: 'longtext', maxLength: 10_000 },
  { key: 'exploitAvailable', header: 'Exploit Available', type: 'text', maxLength: 50 },
  { key: 'responseSme', header: 'Response SME', type: 'longtext', maxLength: 10_000 },
  { key: 'remark', header: 'Remarks', type: 'longtext', maxLength: 10_000 },
  { key: 'validasiTimVa', header: 'Validasi Tim VA', type: 'longtext', maxLength: 10_000 },
  { key: 'tindakLanjut', header: 'Tindak Lanjut', type: 'text', maxLength: 100, followUp: true },
  { key: 'timeline', header: 'Timeline', formLabel: 'Target completion date', type: 'date', followUp: true },
  { key: 'countDays', header: 'Count Days', type: 'int', computed: true },
  { key: 'status', header: 'Status', type: 'text', maxLength: 100, followUp: true },
];

/** Columns the "Update follow-up" dialog changes (Progress was taken out of the app on 2026-11-30). */
export const PATCHING_FOLLOW_UP_KEYS = ['tindakLanjut', 'timeline', 'status', 'vulnStatus', 'pic', 'remark', 'responseSme', 'validasiTimVa'];

export const PATCHING_HEADER = { ...Object.fromEntries(PATCHING_FIELDS.map((f) => [f.key, f.header])), progressPercent: 'Progress' };
/** Names in the change history: the column name, except Timeline, shown as the target completion date (2026-12-09). */
export const PATCHING_HISTORY_LABEL = { ...PATCHING_HEADER, ...Object.fromEntries(PATCHING_FIELDS.filter((f) => f.formLabel).map((f) => [f.key, f.formLabel])) };

export const SLA_STATUS_LABEL = {
  PASSED: 'SLA overdue',
  WITHIN_30: 'Due within 30 days',
  LATER: 'More than 30 days',
  NO_DATE: 'No SLA date',
  RESOLVED: 'Completed',
};
/** What each SLA status means (tooltips). */
export const SLA_STATUS_HINT = {
  PASSED: 'SLA due (First Seen + 180 days) is overdue and Status is not Done.',
  WITHIN_30: 'SLA due falls in the next 30 days and the finding is not completed.',
  LATER: 'SLA due is more than 30 days away and the finding is not completed.',
  NO_DATE: 'First Seen is empty and the finding is not completed.',
  RESOLVED: 'Status is Done.',
};
export const SLA_STATUS_TEXT = {
  PASSED: 'text-sev-critical',
  WITHIN_30: 'text-sev-high',
  LATER: 'text-foreground',
  NO_DATE: 'text-muted-foreground',
  RESOLVED: 'text-muted-foreground',
};
export const SLA_STATUS_DOT = {
  PASSED: 'bg-sev-critical-fill',
  WITHIN_30: 'bg-sev-high-fill',
  LATER: 'bg-sev-low-fill',
  NO_DATE: 'bg-transparent border border-muted-foreground/50',
  RESOLVED: 'bg-st-completed',
};

const ACTION_STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'SLA_OVERDUE', 'OVERDUE', 'COMPLETED', 'UNMAPPED'];
export const PATCHING_ACTION_STATUS_LABEL = Object.fromEntries(ACTION_STATUSES.map((s) => [s, PATCHING_STATUS_LABEL[s]]));

/** How the two app columns are worked out (header tooltips and the detail page). */
export const APP_COLUMN_HINT = {
  slaDue: 'Computed by the app: First Seen + 180 days (SLA CISO). Shown in grey once the finding is Completed (Status Done)',
  priority: 'Computed by the app from SLA due, Tindak Lanjut, target completion date and Status; a Completed finding (Status Done) is always Low',
  actionStatus: 'Computed by the app from Status, as its dropdown list counts it (blank = Not started); otherwise SLA overdue when the SLA due is overdue, then Target date missed when the target completion date is overdue',
};

const opts = (rec) => Object.entries(rec).map(([value, label]) => ({ value, label, count: NaN }));

export const PATCHING_FILTERS = [
  { key: 'slaStatus', label: 'SLA due (app)', group: 'SLA', staticOptions: opts(SLA_STATUS_LABEL) },
  { key: 'firstSeenYear', label: 'First Seen year', group: 'SLA' },
  { key: 'slaDueMonth', label: 'SLA due month', group: 'SLA' },
  { key: 'vulnStatus', label: 'Vuln Status', group: 'Finding', allowEmpty: true },
  { key: 'exploitAvailable', label: 'Exploit Available', group: 'Finding', allowEmpty: true },
  { key: 'ip', label: 'ip', group: 'Finding' },
  { key: 'priority', label: 'Priority', group: 'Follow-up', staticOptions: opts(PRIORITY_LABEL) },
  { key: 'actionStatus', label: 'Action status (app)', group: 'Follow-up', staticOptions: opts(PATCHING_ACTION_STATUS_LABEL) },
  /** From the Patching dashboard heatmap (2026-12-10): Status as its list counts it; not in the list = Not started. */
  { key: 'statusGroup', label: 'Status group', group: 'Follow-up', staticOptions: opts(STATUS_GROUP_LABEL) },
  { key: 'tindakLanjut', label: 'Tindak Lanjut', group: 'Follow-up', allowEmpty: true },
  { key: 'status', label: 'Status', group: 'Follow-up', allowEmpty: true },
  { key: 'notInList', label: 'Not in list', group: 'Follow-up', staticOptions: opts({ tindakLanjut: 'Tindak Lanjut', status: 'Status' }) },
  { key: 'appName', label: 'App Name', group: 'Ownership', allowEmpty: true },
  { key: 'pic', label: 'PIC', group: 'Ownership', allowEmpty: true },
  { key: 'groupName', label: 'Group', group: 'Ownership', allowEmpty: true },
];
export const PATCHING_FILTER_KEYS = PATCHING_FILTERS.map((f) => f.key);
/** Filters shown next to the search box, like the EOS pages: four, in the order of the Compact table. */
export const PATCHING_PRIMARY = ['priority', 'appName', 'tindakLanjut', 'groupName'];
export const DEFAULT_SORT = 'priority';
/** Sorts that start descending, as on the server. */
export const defaultDir = (sort) => (sort === 'updatedAt' || sort === 'priority' ? 'desc' : 'asc');

export function findingLabel(r) {
  return r.pluginName ?? r.ipAddress ?? `Finding #${r.id}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-10-29T05:20:17" -> "Oct 29, 2026 @ 05:20:17" (as written in the sheet). */
export function formatFirstSeen(iso) {
  if (!iso) return '';
  const [date, time = '00:00:00'] = iso.split('T');
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${MONTHS[m - 1]} ${d}, ${y} @ ${time.slice(0, 8)}`;
}

/** Count Days for a Timeline date ("2026-10-22"): |Timeline − today| in days, null without a date. */
export function countDaysFrom(timeline, now = new Date()) {
  const m = timeline ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(timeline) : null;
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.abs(Math.round((t - today) / 86_400_000));
}

/** Value for a datetime-local input. */
export const toDateTimeInput = (iso) => (iso ? iso.slice(0, 19) : '');

/** Case-insensitive count of one value in a summary breakdown. */
export function countOf(list, value) {
  const hit = list?.find((x) => x.value.trim().toLowerCase() === value.toLowerCase());
  return hit ?? { value, count: 0 };
}

export const SLA_PHASE_LABEL = {
  PASSED: 'SLA overdue',
  URGENT: 'Urgent',
  UPCOMING: 'Upcoming',
  PLANNED: 'Planned',
  NO_DATE: 'No SLA date',
  RESOLVED: 'Completed',
};
export const SLA_PHASE_TONE = {
  PASSED: 'text-sev-critical',
  URGENT: 'text-sev-high',
  UPCOMING: 'text-sev-medium',
  PLANNED: 'text-sev-low',
  NO_DATE: 'text-st-unmapped',
  RESOLVED: 'text-muted-foreground',
};
