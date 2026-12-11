export const CATEGORY_LABEL = { OS: 'Operating System', DB: 'Database', HW: 'Hardware' };
export const CATEGORY_PAGE = { OS: 'EOS Operating System', DB: 'EOS DB', HW: 'EOS Hardware' };
export const CATEGORY_PATH = { OS: '/monitoring/os', DB: '/monitoring/db', HW: '/monitoring/hw' };

export const PRIORITY_LABEL = { CRITICAL: 'Critical', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };

/** OVERDUE = the Timeline is overdue: "Target date missed" on the EOS pages and in Patching (EOS said "Overdue" until 2026-12-09). */
export const STATUS_LABEL = {
  NOT_STARTED: 'Not started',
  IN_PROGRESS: 'In progress',
  PENDING: 'Pending',
  ON_HOLD: 'On hold',
  COMPLETED: 'Completed',
  EOS_OVERDUE: 'EOS overdue',
  OVERDUE: 'Target date missed',
  SLA_OVERDUE: 'SLA overdue',
  REQUIRES_ATTENTION: 'Requires attention',
  UNMAPPED: 'Unmapped status',
};

/** Same words as STATUS_LABEL since 2026-12-09 (EOS now says "Target date missed" too); kept for the Patching callers. */
export const PATCHING_STATUS_LABEL = STATUS_LABEL;

/** Status groups of the dashboard heatmap buttons and the Status group filter (2026-12-10). */
export const STATUS_GROUP_LABEL = { NOT_STARTED: 'Not started', IN_PROGRESS: 'In progress', COMPLETED: 'Completed' };
export const STATUS_GROUPS = Object.keys(STATUS_GROUP_LABEL);

export const PHASE_LABEL = {
  REACHED: 'EOS reached',
  IMMEDIATE: 'Immediate action',
  MEDIUM_TERM: 'Medium-term preparation',
  LONG_TERM: 'Long-term preparation',
  MONITOR: 'Monitor',
  NO_DATE: 'No EOS date',
  COMPLETED: 'Completed',
};

/** EOS due groups of the EOS pages (server EOS_DUE); they never overlap. */
export const EOS_DUE_LABEL = {
  PASSED: 'EOS overdue',
  WITHIN_6: 'Within 6 months',
  LATER: 'More than 6 months',
  NO_DATE: 'No EOS date',
  COMPLETED: 'Completed',
};
export const EOS_DUE_HINT = {
  PASSED: 'EOS date is overdue and the follow-up is not completed.',
  WITHIN_6: 'EOS date falls in the next 6 months and the follow-up is not completed.',
  LATER: 'EOS date is more than 6 months away and the follow-up is not completed.',
  NO_DATE: 'EOS date is empty and the follow-up is not completed.',
  COMPLETED: 'The follow-up is completed, whatever the EOS date.',
};

export const MITIGATION_LABEL = {
  UPGRADE: 'Upgrade',
  MANAGE: 'Extend / Manage',
  TERMINATE: 'Terminate',
  UNDECIDED: 'Undecided',
};

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2027-01-12" -> "12 Jan 2027" (the workbook's own format). */
export function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "2026-11-23" -> "23-Nov-26" (the workbook's Timeline format). */
export function formatDateShort(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d}-${MONTHS[m - 1]}-${String(y).slice(2)}`;
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return `${formatDate(dt.toISOString().slice(0, 10))}, ${dt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

/** Human distance for a day count: "in 53 days", "in 7 months", "3.6 years ago". */
export function formatRelativeDays(days) {
  if (days === null || days === undefined) return 'No date';
  if (days === 0) return 'Today';
  const abs = Math.abs(days);
  let text;
  if (abs <= 60) text = `${abs} day${abs === 1 ? '' : 's'}`;
  else if (abs < 730) text = `${Math.round(abs / 30.44)} months`;
  else text = `${(abs / 365.25).toFixed(1)} years`;
  return days > 0 ? `in ${text}` : `${text} ago`;
}

export function formatNumber(n) {
  if (n === null || n === undefined) return '—';
  return n.toLocaleString('en-US');
}

export function quarterLabel(year, quarter) {
  if (!year || !quarter) return '—';
  return `Q${quarter} ${year}`;
}

/** Workbook quarter label of a date, "27-Q1" (as the server's quarterLabelOf); '' with no date. */
export function sheetQuarterOf(date) {
  const m = /^(\d{4})-(\d{2})/.exec(date ?? '');
  return m ? `${m[1].slice(2)}-Q${Math.floor((Number(m[2]) - 1) / 3) + 1}` : '';
}

/** Today's local date as YYYY-MM-DD, to compare with ISO dates such as a Timeline. */
export function todayIso() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}
