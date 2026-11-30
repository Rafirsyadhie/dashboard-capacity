import type { FilterDef } from './filters';
import { PATCHING_STATUS_LABEL, PRIORITY_LABEL, type DisplayStatus, type Priority } from './format';

/** SLA status (server SLA_STATUSES): RESOLVED = Status Done (Status alone decides, 2026-11-27); otherwise from SLA due. */
export type SlaStatus = 'PASSED' | 'WITHIN_30' | 'LATER' | 'NO_DATE' | 'RESOLVED';
/**
 * Action status of a finding (server PATCHING_ACTION_STATUSES): Completed = Status Done, then SLA
 * overdue, then Timeline missed (code OVERDUE), else the mapped Status.
 */
export type PatchingActionStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'SLA_OVERDUE' | 'OVERDUE' | 'COMPLETED' | 'UNMAPPED';
type FieldType = 'text' | 'longtext' | 'ip' | 'date' | 'datetime' | 'int';

export interface PatchingRow {
  id: number;
  ipAddress: string | null;
  ipAddressNormalized: string | null;
  appName: string | null;
  pluginName: string | null;
  solution: string | null;
  /** Wall-clock date-time as written in the sheet, "2026-10-29T05:20:17". */
  firstSeen: string | null;
  firstSeenRaw: string | null;
  pic: string | null;
  department: string | null;
  agingStatus: string | null;
  slaCiso: number | null;
  vulnStatus: string | null;
  priorityCiso: string | null;
  tindakLanjut: string | null;
  timeline: string | null;
  timelineRaw: string | null;
  /** Days between Timeline and today, computed by the server (the sheet formula ABS(Timeline-TODAY())). */
  countDays: number | null;
  status: string | null;
  dac: string | null;
  remark: string | null;
  note: string | null;
  /** Progress (%) of the follow-up; not a sheet column. Status Done sets it to 100. */
  progressPercent: number;
  origin: 'IMPORT' | 'MANUAL' | 'SEED';
  updatedAt: string | null;
  /** First Seen + sla_ciso days, computed by the server. */
  slaDue: string | null;
  slaStatus: SlaStatus;
  /** Planned / Upcoming / Urgent by the months since First Seen, set in Settings (2026-11-27). */
  slaPhase: PatchingSlaPhase;
  /** Action timing: First Seen + start months (earlier for priority_ciso Critical or High). Not sent without recommendations.view. */
  suggestedStart?: string | null;
  /** Action timing: SLA due − finish buffer. Not sent without recommendations.view. */
  recommendedFinish?: string | null;
  /** Computed by the server from the SLA phase, priority_ciso, Tindak Lanjut, Timeline, action timing and Status. */
  priority: Priority;
  priorityScore: number;
  actionStatus: PatchingActionStatus;
}

export interface PatchingSummary {
  total: number;
  hosts: number;
  agingStatus: { value: string; count: number }[];
  vulnStatus: { value: string; count: number }[];
  slaStatus: Record<SlaStatus, number>;
  /** Counts of the page tabs (every filter except the tab). */
  tabs: Record<string, number>;
  /** Summary charts (every filter except the tab). */
  charts: { actionStatus: Record<string, number>; priority: Record<string, number>; sla: Record<string, number> };
}

export interface PatchingList {
  items: PatchingRow[];
  total: number;
  page: number;
  pageSize: number;
  summary: PatchingSummary;
}

export interface PatchingColumnDef {
  id: string;
  header: string;
  type: FieldType | 'sla' | 'priority' | 'actionStatus' | 'progress';
  sortKey: string;
  app?: boolean;
}

export interface PatchingDetail extends PatchingRow {
  /** Next steps for this finding (the first is the headline) and the points behind its score (2026-11-26); null without recommendations.view. */
  recommendation: { nextSteps: string[]; reasons: { label: string; points: number }[] } | null;
  sameHost: { id: number; pluginName: string | null; tindakLanjut: string | null; agingStatus: string | null; vulnStatus: string | null; firstSeen: string | null; slaDue: string | null; slaStatus: SlaStatus; priority: Priority; actionStatus: PatchingActionStatus }[];
  sourceValues: { columnIndex: number; sourceColumn: string; rawValue: string | null }[];
  provenance: { origin: string; sourceRowNumber: number | null; createdAt: string; updatedAt: string; createdBy: string | null; updatedBy: string | null };
  history: { id: number; action: string; summary: string; username: string | null; createdAt: string; changes: { field: string; oldValue: string | null; newValue: string | null }[] }[];
  /** "Team notes", newest first (added 2026-11-27). */
  /** priority and status: as they were when the note was written (null on notes older than 2026-11-27). */
  notes: { id: number; body: string; createdAt: string; author: string; priority: Priority | null; status: DisplayStatus | 'UNMAPPED' | null }[];
}

/** `computed`: worked out by the app (Count Days), shown in its sheet position but never edited. */
export type PatchingField = { key: keyof PatchingRow; header: string; type: FieldType; maxLength?: number; computed?: boolean };

/** The 18 columns of the patching sheet (A–R), with the sheet's headers and order (Dept shown as Department). */
export const PATCHING_FIELDS: PatchingField[] = [
  { key: 'ipAddress', header: 'ip', type: 'ip', maxLength: 100 },
  { key: 'appName', header: 'appname', type: 'text', maxLength: 200 },
  { key: 'pluginName', header: 'pluginName', type: 'text', maxLength: 500 },
  { key: 'solution', header: 'solution', type: 'longtext', maxLength: 10_000 },
  { key: 'firstSeen', header: 'First Seen', type: 'datetime' },
  { key: 'pic', header: 'pic', type: 'text', maxLength: 150 },
  { key: 'department', header: 'Department', type: 'text', maxLength: 100 },
  { key: 'agingStatus', header: 'agingStatus', type: 'text', maxLength: 50 },
  { key: 'slaCiso', header: 'sla_ciso', type: 'int' },
  { key: 'vulnStatus', header: 'vuln_status', type: 'text', maxLength: 50 },
  { key: 'priorityCiso', header: 'priority_ciso', type: 'text', maxLength: 100 },
  { key: 'tindakLanjut', header: 'Tindak Lanjut', type: 'text', maxLength: 100 },
  { key: 'timeline', header: 'Timeline', type: 'date' },
  { key: 'countDays', header: 'Count Days', type: 'int', computed: true },
  { key: 'status', header: 'Status', type: 'text', maxLength: 100 },
  { key: 'dac', header: 'DAC', type: 'text', maxLength: 100 },
  { key: 'remark', header: 'Remark', type: 'longtext', maxLength: 10_000 },
  { key: 'note', header: 'Note', type: 'longtext', maxLength: 10_000 },
];

/** Columns the "Update follow-up" dialog changes; same list as the server's PATCHING_FOLLOW_UP_KEYS. */
export const PATCHING_FOLLOW_UP_KEYS = ['tindakLanjut', 'timeline', 'status', 'vulnStatus', 'dac', 'pic', 'remark', 'note', 'progressPercent'] as const satisfies readonly (keyof PatchingRow)[];

export const PATCHING_HEADER = { ...Object.fromEntries(PATCHING_FIELDS.map((f) => [f.key, f.header])), progressPercent: 'Progress' } as Record<string, string>;

export const SLA_STATUS_LABEL: Record<SlaStatus, string> = {
  PASSED: 'SLA overdue',
  WITHIN_30: 'Due within 30 days',
  LATER: 'Due later',
  NO_DATE: 'No SLA date',
  RESOLVED: 'Completed',
};
/** What each SLA status means (tooltips). */
export const SLA_STATUS_HINT: Record<SlaStatus, string> = {
  PASSED: 'SLA due (First Seen + sla_ciso days) has passed and Status is not Done.',
  WITHIN_30: 'SLA due falls in the next 30 days and the finding is not completed.',
  LATER: 'SLA due is more than 30 days away and the finding is not completed.',
  NO_DATE: 'First Seen or sla_ciso is empty and the finding is not completed.',
  RESOLVED: 'Status is Done.',
};
export const SLA_STATUS_TEXT: Record<SlaStatus, string> = {
  PASSED: 'text-sev-critical',
  WITHIN_30: 'text-sev-high',
  LATER: 'text-foreground',
  NO_DATE: 'text-muted-foreground',
  RESOLVED: 'text-muted-foreground',
};
export const SLA_STATUS_DOT: Record<SlaStatus, string> = {
  PASSED: 'bg-sev-critical',
  WITHIN_30: 'bg-sev-high',
  LATER: 'bg-sev-low',
  NO_DATE: 'bg-transparent border border-muted-foreground/50',
  RESOLVED: 'bg-st-completed',
};

const ACTION_STATUSES: PatchingActionStatus[] = ['NOT_STARTED', 'IN_PROGRESS', 'SLA_OVERDUE', 'OVERDUE', 'COMPLETED', 'UNMAPPED'];
export const PATCHING_ACTION_STATUS_LABEL = Object.fromEntries(ACTION_STATUSES.map((s) => [s, PATCHING_STATUS_LABEL[s]])) as Record<PatchingActionStatus, string>;

/** How the two app columns are worked out (header tooltips and the detail page). */
export const APP_COLUMN_HINT: Record<string, string> = {
  slaDue: 'Computed by the app: First Seen + sla_ciso days; not a patching sheet column. Shown in grey once the finding is Completed (Status Done)',
  priority: 'Computed by the app from SLA due, priority_ciso, Tindak Lanjut, Timeline and Status; a Completed finding (Status Done) is always Low',
  progressPercent: 'Progress (%) of the follow-up, filled in Update follow-up; Status Done sets it to 100%',
  actionStatus: 'Computed by the app from Status only: Done = Completed, Not Done = In progress, blank = Not started; otherwise SLA overdue when the SLA due has passed, then Timeline missed when the Timeline has passed',
};

const opts = (rec: Record<string, string>) => Object.entries(rec).map(([value, label]) => ({ value, label, count: NaN }));

export const PATCHING_FILTERS: FilterDef[] = [
  { key: 'agingStatus', label: 'agingStatus', group: 'SLA', allowEmpty: true },
  { key: 'slaStatus', label: 'SLA due (app)', group: 'SLA', staticOptions: opts(SLA_STATUS_LABEL) },
  { key: 'slaCiso', label: 'sla_ciso', group: 'SLA', allowEmpty: true },
  { key: 'firstSeenYear', label: 'First Seen year', group: 'SLA' },
  { key: 'slaDueMonth', label: 'SLA due month', group: 'SLA' },
  { key: 'vulnStatus', label: 'vuln_status', group: 'Finding', allowEmpty: true },
  { key: 'priorityCiso', label: 'priority_ciso', group: 'Finding', allowEmpty: true },
  { key: 'ip', label: 'ip', group: 'Finding' },
  { key: 'priority', label: 'Priority', group: 'Follow-up', staticOptions: opts(PRIORITY_LABEL) },
  { key: 'actionStatus', label: 'Action status (app)', group: 'Follow-up', staticOptions: opts(PATCHING_ACTION_STATUS_LABEL) },
  { key: 'tindakLanjut', label: 'Tindak Lanjut', group: 'Follow-up', allowEmpty: true },
  { key: 'status', label: 'Status', group: 'Follow-up', allowEmpty: true },
  { key: 'dac', label: 'DAC', group: 'Follow-up', allowEmpty: true },
  { key: 'appName', label: 'appname', group: 'Ownership', allowEmpty: true },
  { key: 'pic', label: 'pic', group: 'Ownership', allowEmpty: true },
  { key: 'department', label: 'Department', group: 'Ownership', allowEmpty: true },
];
export const PATCHING_FILTER_KEYS = PATCHING_FILTERS.map((f) => f.key);
/** Filters shown next to the search box, like the EOS pages: four, in the order of the Compact table. */
export const PATCHING_PRIMARY = ['priority', 'appName', 'tindakLanjut', 'department'];
export const DEFAULT_SORT = 'priority';
/** Sorts that start descending, as on the server. */
export const defaultDir = (sort: string | null) => (sort === 'updatedAt' || sort === 'priority' ? 'desc' : 'asc');

export function findingLabel(r: Pick<PatchingRow, 'pluginName' | 'ipAddress' | 'id'>): string {
  return r.pluginName ?? r.ipAddress ?? `Finding #${r.id}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-10-29T05:20:17" -> "Oct 29, 2026 @ 05:20:17" (as written in the sheet). */
export function formatFirstSeen(iso: string | null | undefined): string {
  if (!iso) return '';
  const [date, time = '00:00:00'] = iso.split('T');
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${MONTHS[m - 1]} ${d}, ${y} @ ${time.slice(0, 8)}`;
}

/** Count Days for a Timeline date ("2026-10-22"): |Timeline − today| in days, null without a date. */
export function countDaysFrom(timeline: string | null | undefined, now = new Date()): number | null {
  const m = timeline ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(timeline) : null;
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.abs(Math.round((t - today) / 86_400_000));
}

/** Value for a datetime-local input. */
export const toDateTimeInput = (iso: string | null | undefined) => (iso ? iso.slice(0, 19) : '');

/** Case-insensitive count of one value in a summary breakdown. */
export function countOf(list: { value: string; count: number }[] | undefined, value: string): { value: string; count: number } {
  const hit = list?.find((x) => x.value.trim().toLowerCase() === value.toLowerCase());
  return hit ?? { value, count: 0 };
}

/** One recommendation per host (GET /patching/recommendations, BUSINESS_RULES §7). */
export interface PatchingHostRecommendation {
  /** Normalised ip (else as written); null for findings without an ip. */
  host: string | null;
  appNames: string[];
  pics: string[];
  departments: string[];
  priority: Priority;
  score: number;
  topFindingId: number;
  topFindingName: string | null;
  reasons: { label: string; points: number }[];
  /** Earliest SLA due of the open findings. */
  slaDue: string | null;
  slaStatus: SlaStatus | null;
  oldestFirstSeen: string | null;
  allResolved: boolean;
  counts: {
    total: number;
    open: number;
    resolved: number;
    slaPassed: number;
    dueSoon: number;
    noSlaDate: number;
    noTindakLanjut: number;
    overdue: number;
    timelineAfterSla: number;
    unmapped: number;
  };
  nextSteps: string[];
  findings: { id: number; pluginName: string | null; priority: Priority; priorityScore: number; slaDue: string | null; slaStatus: SlaStatus; actionStatus: PatchingActionStatus; tindakLanjut: string | null; timeline: string | null }[];
}

export interface PatchingRecommendations {
  items: PatchingHostRecommendation[];
  total: number;
  page: number;
  pageSize: number;
  findings: number;
  byPriority: Record<Priority, number>;
  truncated: boolean;
}

export type PatchingSlaPhase = 'PASSED' | 'URGENT' | 'UPCOMING' | 'PLANNED' | 'NO_DATE' | 'RESOLVED';
export const SLA_PHASE_LABEL: Record<PatchingSlaPhase, string> = {
  PASSED: 'SLA overdue',
  URGENT: 'Urgent',
  UPCOMING: 'Upcoming',
  PLANNED: 'Planned',
  NO_DATE: 'No SLA date',
  RESOLVED: 'Completed',
};
export const SLA_PHASE_TONE: Record<PatchingSlaPhase, string> = {
  PASSED: 'text-sev-critical',
  URGENT: 'text-sev-high',
  UPCOMING: 'text-sev-medium',
  PLANNED: 'text-sev-low',
  NO_DATE: 'text-st-unmapped',
  RESOLVED: 'text-muted-foreground',
};

/** Patching recommendation rules (Settings → Recommendations → Patching), same shape as the server's PatchingScoring. */
export type PatchingPriorityRules = {
  phases: { upcomingFromMonths: number; urgentFromMonths: number };
  timing: { startMonths: number; criticalEarlierMonths: number; finishBufferDays: number };
  points: {
    phase: Record<'PASSED' | 'URGENT' | 'UPCOMING' | 'PLANNED' | 'NO_DATE', number>;
    ciso: Record<'critical' | 'high' | 'medium' | 'low' | 'other', number>;
    noTindakLanjut: number;
    timelinePassed: number;
    startPassedNotStarted: number;
    unmappedStatus: number;
  };
  cutoffs: { critical: number; high: number; medium: number };
};
