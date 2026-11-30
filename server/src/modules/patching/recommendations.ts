import { PATCHING_STATUS_MAP, type PatchingPriority } from '../../domain/patching';
import { patchingScoring } from '../../domain/patching-scoring';
import { formatDisplayDate } from '../../lib/dates';
import type { PatchingRow } from './query';

/**
 * Patching recommendations (BUSINESS_RULES §7, decided 2026-11-26): one recommendation per
 * host (ip), because the work is done per host (one Windows Update, kernel or JDK upgrade closes
 * several findings) and in the team's sheet a pluginName rarely repeats across hosts.
 *
 * The host takes the priority of its highest finding and the earliest SLA due of its open
 * findings. Deterministic: the same findings on the same day give the same result. Uses only the
 * findings' own columns (Patching is not linked to the EOS records or the inventory).
 */

export interface Reason {
  label: string;
  points: number;
}

export interface HostFinding {
  id: number;
  pluginName: string | null;
  priority: PatchingPriority;
  priorityScore: number;
  slaDue: string | null;
  slaStatus: PatchingRow['slaStatus'];
  actionStatus: PatchingRow['actionStatus'];
  tindakLanjut: string | null;
  timeline: string | null;
}

export interface HostCounts {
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
}

export interface HostRecommendation {
  /** Normalised ip (else as written); null for findings without an ip. */
  host: string | null;
  appNames: string[];
  pics: string[];
  departments: string[];
  priority: PatchingPriority;
  score: number;
  /** The finding that sets the host priority, and why it scores what it does. */
  topFindingId: number;
  topFindingName: string | null;
  reasons: Reason[];
  /** Earliest SLA due of the open findings (null when none has one, or all are resolved). */
  slaDue: string | null;
  slaStatus: PatchingRow['slaStatus'] | null;
  oldestFirstSeen: string | null;
  allResolved: boolean;
  counts: HostCounts;
  nextSteps: string[];
  findings: HostFinding[];
}

const isBlank = (v: string | null | undefined) => !v || v.trim() === '';
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const findingsOf = (n: number) => plural(n, 'finding');
/** "2026-11-26" -> "26 Nov 2026", as dates are shown in the app. */
const show = (iso: string | null) => (iso ? formatDisplayDate(new Date(`${iso.slice(0, 10)}T00:00:00Z`)) : '');

/** Status mapped as written, like BASE_STATUS_SQL. */
function baseStatus(status: string | null): 'NOT_STARTED' | 'COMPLETED' | 'IN_PROGRESS' | 'UNMAPPED' {
  if (isBlank(status)) return 'NOT_STARTED';
  const s = status!.trim().toLowerCase();
  if (PATCHING_STATUS_MAP.COMPLETED.includes(s)) return 'COMPLETED';
  if (PATCHING_STATUS_MAP.IN_PROGRESS.includes(s)) return 'IN_PROGRESS';
  return 'UNMAPPED';
}

/**
 * The points behind a finding's priority score, mirroring priorityScoreSql (query.ts): the sum,
 * capped at 100, is the finding's priorityScore. A resolved finding has none (score 0).
 */
export function findingReasons(r: PatchingRow, today: string): Reason[] {
  if (r.slaStatus === 'RESOLVED') return [];
  const pts = patchingScoring().points;
  const out: Reason[] = [];
  const ph = patchingScoring().phases;
  if (r.slaPhase === 'PASSED') out.push({ label: `SLA overdue (due ${show(r.slaDue)})`, points: pts.phase.PASSED });
  else if (r.slaPhase === 'URGENT') out.push({ label: `Urgent: ${ph.urgentFromMonths}+ months since First Seen, SLA due ${show(r.slaDue)}`, points: pts.phase.URGENT });
  else if (r.slaPhase === 'UPCOMING') out.push({ label: `Upcoming: ${ph.upcomingFromMonths}–${ph.urgentFromMonths} months since First Seen`, points: pts.phase.UPCOMING });
  else if (r.slaPhase === 'PLANNED') out.push({ label: `Planned: under ${ph.upcomingFromMonths} months since First Seen`, points: pts.phase.PLANNED });
  else if (r.slaPhase === 'NO_DATE') out.push({ label: 'No SLA date (First Seen or sla_ciso empty)', points: pts.phase.NO_DATE });
  const ciso = (r.priorityCiso ?? '').toLowerCase();
  const level = ciso.includes('critical') ? 'critical' : ciso.includes('high') ? 'high' : ciso.includes('medium') ? 'medium' : ciso.includes('low') ? 'low' : 'other';
  out.push({ label: isBlank(r.priorityCiso) ? 'priority_ciso blank' : `priority_ciso "${r.priorityCiso}"`, points: pts.ciso[level] });
  if (isBlank(r.tindakLanjut)) out.push({ label: 'Tindak Lanjut blank', points: pts.noTindakLanjut });
  if (r.timeline && r.timeline < today) out.push({ label: `Timeline missed (${show(r.timeline)})`, points: pts.timelinePassed });
  if (startPassed(r, today)) out.push({ label: `Start overdue: the suggested start (${show(r.suggestedStart)}) has passed and work has not started`, points: pts.startPassedNotStarted });
  if (baseStatus(r.status) === 'UNMAPPED') out.push({ label: `Status "${r.status}" not recognised`, points: pts.unmappedStatus });
  return out.filter((x) => x.points > 0);
}

/** Suggested start passed while the work has not started and the SLA due has not passed, like startPassedSql (query.ts). */
function startPassed(r: PatchingRow, today: string): boolean {
  const status = baseStatus(r.status);
  return (status === 'NOT_STARTED' || status === 'UNMAPPED') && !!r.slaDue && r.slaDue >= today && !!r.suggestedStart && r.suggestedStart < today;
}

export function priorityOf(score: number): PatchingPriority {
  const c = patchingScoring().cutoffs;
  return score >= c.critical ? 'CRITICAL' : score >= c.high ? 'HIGH' : score >= c.medium ? 'MEDIUM' : 'LOW';
}

const distinct = (values: (string | null)[]) => [...new Set(values.filter((v): v is string => !isBlank(v)).map((v) => v.trim()))].sort((a, b) => a.localeCompare(b));
const minDate = (values: (string | null)[]) => values.filter((v): v is string => !!v).sort()[0] ?? null;
const daysBetween = (later: string, earlier: string) => Math.round((Date.parse(later) - Date.parse(earlier)) / 86_400_000);

/** Written next steps for a host, most urgent first. */
function nextSteps(open: PatchingRow[], c: HostCounts, today: string): string[] {
  if (c.open === 0) return ['All findings on this host are completed (Status Done).'];
  const steps: string[] = [];
  const passed = open.filter((r) => r.slaStatus === 'PASSED');
  if (passed.length) steps.push(`Patch the ${findingsOf(passed.length)} with SLA overdue first (SLA due since ${show(minDate(passed.map((r) => r.slaDue)))}).`);
  if (c.overdue) steps.push(`Timeline missed on ${findingsOf(c.overdue)}: update the Timeline or escalate.`);
  if (c.noTindakLanjut) steps.push(`Decide the Tindak Lanjut (Patch, Terminate or Assessment) for ${findingsOf(c.noTindakLanjut)}.`);
  if (c.timelineAfterSla) steps.push(`The Timeline of ${findingsOf(c.timelineAfterSla)} is after its SLA due: bring it forward.`);
  const late = open.filter((r) => startPassed(r, today));
  if (late.length) steps.push(`Start patching ${findingsOf(late.length)}: the suggested start (from ${show(minDate(late.map((r) => r.suggestedStart)))}) has passed and work has not started (Start overdue).`);
  const soon = open.filter((r) => r.slaStatus === 'WITHIN_30');
  if (soon.length) {
    const first = show(minDate(soon.map((r) => r.slaDue)));
    steps.push(soon.length === 1 ? `1 finding reaches its SLA within 30 days (on ${first}).` : `${soon.length} findings reach their SLA within 30 days (the first on ${first}).`);
  }
  if (c.unmapped) steps.push(`Status value not recognised on ${findingsOf(c.unmapped)}: correct the Status.`);
  if (c.noSlaDate) steps.push(`First Seen or sla_ciso is empty on ${findingsOf(c.noSlaDate)}: the SLA due cannot be computed.`);
  const oldest = minDate(open.map((r) => r.firstSeen?.slice(0, 10) ?? null));
  if (oldest && daysBetween(today, oldest) > 365) {
    steps.push(`The oldest open finding was first seen on ${show(oldest)} (${daysBetween(today, oldest)} days ago): this host may have missed several patch cycles.`);
  }
  if (c.open > 1) steps.push(`Plan the ${c.open} open findings of this host in one maintenance window: one OS or package update often closes several at once.`);
  if (steps.length === 0) steps.push('On track: keep each Timeline before its SLA due.');
  return steps;
}

export interface FindingRecommendation {
  /** Written next steps for this finding, most urgent first; the first is the headline. */
  nextSteps: string[];
  reasons: Reason[];
}

/**
 * The recommendation shown on a finding's detail page (2026-11-26): the host rules above applied
 * to one finding, plus the points behind its score.
 */
export function recommendFinding(r: PatchingRow, today: string): FindingRecommendation {
  const reasons = findingReasons(r, today);
  if (r.slaStatus === 'RESOLVED') return { nextSteps: ['Completed: Status is Done. Nothing more to do.'], reasons };
  const steps: string[] = [];
  const status = baseStatus(r.status);
  if (r.slaStatus === 'PASSED') steps.push(`Patch this finding now: its SLA is overdue (due ${show(r.slaDue)}).`);
  if (r.timeline && r.timeline < today) steps.push(`The Timeline (${show(r.timeline)}) was missed: update it or escalate.`);
  if (isBlank(r.tindakLanjut)) steps.push('Decide the Tindak Lanjut (Patch, Terminate or Assessment).');
  if (r.timeline && r.slaDue && r.timeline > r.slaDue) steps.push(`The Timeline (${show(r.timeline)}) is after the SLA due (${show(r.slaDue)}): bring it forward.`);
  if (startPassed(r, today)) steps.push(`Start patching: the suggested start (${show(r.suggestedStart)}) has passed and work has not started (Start overdue).`);
  if (r.slaStatus === 'WITHIN_30') steps.push(`Patch before the SLA due on ${show(r.slaDue)} (${daysBetween(r.slaDue!, today)} days left).`);
  if (status === 'UNMAPPED') steps.push(`Status "${r.status}" is not recognised: correct the Status.`);
  if (r.slaStatus === 'NO_DATE') steps.push('First Seen or sla_ciso is empty: the SLA due cannot be computed.');
  const firstSeen = r.firstSeen?.slice(0, 10) ?? null;
  if (firstSeen && daysBetween(today, firstSeen) > 365) steps.push(`First seen on ${show(firstSeen)} (${daysBetween(today, firstSeen)} days ago).`);
  if (steps.length === 0) {
    const by = r.recommendedFinish ?? r.slaDue;
    const start = status === 'NOT_STARTED' && r.suggestedStart ? `start by ${show(r.suggestedStart)} and ` : '';
    steps.push(by ? `On track: ${start}finish by ${show(by)} (SLA due ${show(r.slaDue)}).` : 'On track.');
  }
  return { nextSteps: steps, reasons };
}

export function hostKey(r: Pick<PatchingRow, 'ipAddress' | 'ipAddressNormalized'>): string | null {
  const ip = (r.ipAddressNormalized ?? r.ipAddress ?? '').trim();
  return ip || null;
}

/** One recommendation per host, most urgent first. `today` is an ISO date (YYYY-MM-DD). */
export function recommendHosts(rows: PatchingRow[], today: string): HostRecommendation[] {
  const groups = new Map<string, PatchingRow[]>();
  for (const r of rows) {
    const key = hostKey(r) ?? '';
    const g = groups.get(key);
    if (g) g.push(r);
    else groups.set(key, [r]);
  }

  const out: HostRecommendation[] = [];
  for (const [key, all] of groups) {
    const findings = [...all].sort((a, b) => b.priorityScore - a.priorityScore || (a.slaDue ?? '9999').localeCompare(b.slaDue ?? '9999') || a.id - b.id);
    const open = findings.filter((r) => r.slaStatus !== 'RESOLVED');
    const top = findings[0];
    const counts: HostCounts = {
      total: findings.length,
      open: open.length,
      resolved: findings.length - open.length,
      slaPassed: open.filter((r) => r.slaStatus === 'PASSED').length,
      dueSoon: open.filter((r) => r.slaStatus === 'WITHIN_30').length,
      noSlaDate: open.filter((r) => r.slaStatus === 'NO_DATE').length,
      noTindakLanjut: open.filter((r) => isBlank(r.tindakLanjut)).length,
      // Timeline missed, also on findings whose SLA is overdue (their action status shows SLA overdue).
      overdue: open.filter((r) => r.timeline && r.timeline < today).length,
      timelineAfterSla: open.filter((r) => r.timeline && r.slaDue && r.timeline > r.slaDue).length,
      unmapped: open.filter((r) => baseStatus(r.status) === 'UNMAPPED').length,
    };
    const slaDue = minDate(open.map((r) => r.slaDue));
    out.push({
      host: key || null,
      appNames: distinct(findings.map((r) => r.appName)),
      pics: distinct(findings.map((r) => r.pic)),
      departments: distinct(findings.map((r) => r.department)),
      priority: top.priority,
      score: top.priorityScore,
      topFindingId: top.id,
      topFindingName: top.pluginName,
      reasons: findingReasons(top, today),
      slaDue,
      slaStatus: slaDue ? (open.find((r) => r.slaDue === slaDue)?.slaStatus ?? null) : open.length ? 'NO_DATE' : 'RESOLVED',
      oldestFirstSeen: minDate(open.map((r) => r.firstSeen?.slice(0, 10) ?? null)),
      allResolved: open.length === 0,
      counts,
      nextSteps: nextSteps(open, counts, today),
      findings: findings.map((r) => ({
        id: r.id,
        pluginName: r.pluginName,
        priority: r.priority,
        priorityScore: r.priorityScore,
        slaDue: r.slaDue,
        slaStatus: r.slaStatus,
        actionStatus: r.actionStatus,
        tindakLanjut: r.tindakLanjut,
        timeline: r.timeline,
      })),
    });
  }

  return out.sort(
    (a, b) =>
      b.score - a.score ||
      (a.slaDue ?? '9999').localeCompare(b.slaDue ?? '9999') ||
      b.counts.open - a.counts.open ||
      (a.host ?? '~').localeCompare(b.host ?? '~', undefined, { numeric: true }),
  );
}
