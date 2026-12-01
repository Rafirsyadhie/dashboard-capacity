export type Category = 'OS' | 'DB' | 'HW';
export type Priority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type DisplayStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'PENDING' | 'ON_HOLD' | 'COMPLETED' | 'OVERDUE' | 'REQUIRES_ATTENTION';
export type ActionStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'PENDING' | 'ON_HOLD' | 'COMPLETED' | 'UNMAPPED';
export type Phase = 'REACHED' | 'IMMEDIATE' | 'MEDIUM_TERM' | 'LONG_TERM' | 'MONITOR' | 'NO_DATE';
export type Mitigation = 'UPGRADE' | 'MANAGE' | 'TERMINATE' | 'UNDECIDED';

export const CATEGORY_LABEL: Record<Category, string> = { OS: 'Operating System', DB: 'Database', HW: 'Hardware' };
export const CATEGORY_PAGE: Record<Category, string> = { OS: 'EOS Operating System', DB: 'EOS DB', HW: 'EOS Hardware' };
export const CATEGORY_PATH: Record<Category, string> = { OS: '/monitoring/os', DB: '/monitoring/db', HW: '/monitoring/hw' };

export const PRIORITY_LABEL: Record<Priority, string> = { CRITICAL: 'Critical', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };

/** Statuses a StatusBadge shows: EOS display statuses plus Patching's SLA overdue. */
export type BadgeStatus = DisplayStatus | 'UNMAPPED' | 'SLA_OVERDUE';

/** OVERDUE = the Timeline has passed: "Overdue" on the EOS pages, "Timeline missed" in Patching (PATCHING_STATUS_LABEL). */
export const STATUS_LABEL: Record<BadgeStatus, string> = {
  NOT_STARTED: 'Not started',
  IN_PROGRESS: 'In progress',
  PENDING: 'Pending',
  ON_HOLD: 'On hold',
  COMPLETED: 'Completed',
  OVERDUE: 'Overdue',
  SLA_OVERDUE: 'SLA overdue',
  REQUIRES_ATTENTION: 'Requires attention',
  UNMAPPED: 'Unmapped status',
};

/** Patching has two deadlines (Timeline and SLA), so a passed Timeline is named "Timeline missed" there (2026-11-30). */
export const PATCHING_STATUS_LABEL: Record<BadgeStatus, string> = { ...STATUS_LABEL, OVERDUE: 'Timeline missed' };

export const PHASE_LABEL: Record<Phase, string> = {
  REACHED: 'EOS reached',
  IMMEDIATE: 'Immediate action',
  MEDIUM_TERM: 'Medium-term preparation',
  LONG_TERM: 'Long-term preparation',
  MONITOR: 'Monitor',
  NO_DATE: 'No EOS date',
};

export const MITIGATION_LABEL: Record<Mitigation, string> = {
  UPGRADE: 'Upgrade',
  MANAGE: 'Extend / Manage',
  TERMINATE: 'Terminate',
  UNDECIDED: 'Undecided',
};

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2027-01-12" -> "12 Jan 2027" (the workbook's own format). */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "2026-11-23" -> "23-Nov-26" (the workbook's Timeline format). */
export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d}-${MONTHS[m - 1]}-${String(y).slice(2)}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return `${formatDate(dt.toISOString().slice(0, 10))}, ${dt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

/** Human distance for a day count: "in 53 days", "in 7 months", "3.6 years ago". */
export function formatRelativeDays(days: number | null | undefined): string {
  if (days === null || days === undefined) return 'No date';
  if (days === 0) return 'Today';
  const abs = Math.abs(days);
  let text: string;
  if (abs <= 60) text = `${abs} day${abs === 1 ? '' : 's'}`;
  else if (abs < 730) text = `${Math.round(abs / 30.44)} months`;
  else text = `${(abs / 365.25).toFixed(1)} years`;
  return days > 0 ? `in ${text}` : `${text} ago`;
}

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return n.toLocaleString('en-US');
}

export function quarterLabel(year: number | null, quarter: number | null): string {
  if (!year || !quarter) return '—';
  return `Q${quarter} ${year}`;
}

/** Workbook quarter label of a date, "27-Q1" (as the server's quarterLabelOf); '' with no date. */
export function sheetQuarterOf(date: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})/.exec(date ?? '');
  return m ? `${m[1].slice(2)}-Q${Math.floor((Number(m[2]) - 1) / 3) + 1}` : '';
}

/** Today's local date as YYYY-MM-DD, to compare with ISO dates such as a Timeline. */
export function todayIso(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}
