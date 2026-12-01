import type { Request, Response } from 'express';
import { z } from 'zod';
import { canSeeRecommendations, currentUser } from '../../auth/middleware';
import { PATCHING_ACTION_STATUS_LABEL, PATCHING_PRIORITY_LABEL, PATCHING_SLA_PHASE_LABEL, patchingFieldLabel, PATCHING_COLUMN } from '../../domain/patching';
import { auditContext, writeAudit } from '../../lib/audit';
import { formatDisplayDate, todayUtc } from '../../lib/dates';
import { parse } from '../../lib/http';
import { prisma } from '../../lib/prisma';
import { fileStamp } from '../exports/tabular';
import { loadPatchingDetail, type PatchingDetail } from '../patching/patching.routes';
import { loadRecordDetail, type RecordDetail } from '../records/records.routes';
import { writeDetailPdf, writeDetailWorkbook, type Block, type Cell, type DetailReport, type Section, type Tile } from './detail-render';

/**
 * "Download report" on the detail page of an EOS record and of a patching finding (added
 * 2026-12-01 at the project owner's request): everything the page shows except its Source and
 * provenance panel, as PDF or Excel. The recommendation is left out for users without
 * recommendations.view, as on the page.
 */

const idParam = z.object({ id: z.coerce.number().int().positive() });
const formatSchema = z.object({ format: z.enum(['pdf', 'xlsx']).default('pdf') });

// ---------------------------------------------------------------------------
// Formatting (the page's wording)
// ---------------------------------------------------------------------------
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DASH = '—';
const TZ = () => process.env.APP_TIMEZONE || 'Asia/Jakarta';

/** "2027-01-12" -> "12 Jan 2027". */
function fmtDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : iso;
}
/** "2026-11-23" -> "23-Nov-26" (the sheet's Timeline format). */
function fmtShort(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return y && m && d ? `${d}-${MONTHS[m - 1]}-${String(y).slice(2)}` : iso;
}
/** "1 Dec 2026, 14:05" in the app's time zone. */
function fmtDateTime(v: Date | string | null | undefined): string | null {
  if (!v) return null;
  const d = typeof v === 'string' ? new Date(v) : v;
  if (Number.isNaN(d.getTime())) return String(v);
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: TZ(), hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
  return `${formatDisplayDate(todayUtc(undefined, d))}, ${time}`;
}
/** "2026-10-29T05:20:17" -> "Oct 29, 2026 @ 05:20:17" (as written in the sheet). */
function fmtFirstSeen(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const [date, time = '00:00:00'] = iso.split('T');
  const [y, m, d] = date.split('-').map(Number);
  return y && m && d ? `${MONTHS[m - 1]} ${d}, ${y} @ ${time.slice(0, 8)}` : iso;
}
/** "in 53 days", "in 7 months", "3.6 years ago". */
function relDays(days: number | null | undefined): string {
  if (days === null || days === undefined) return 'No date';
  if (days === 0) return 'Today';
  const abs = Math.abs(days);
  const text = abs <= 60 ? `${abs} day${abs === 1 ? '' : 's'}` : abs < 730 ? `${Math.round(abs / 30.44)} months` : `${(abs / 365.25).toFixed(1)} years`;
  return days > 0 ? `in ${text}` : `${text} ago`;
}
function daysFromToday(iso: string | null | undefined, todayIso: string): number | null {
  if (!iso) return null;
  return Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(todayIso)) / 86_400_000);
}
const joinParts = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ') || null;
const pointsText = (p: number | null) => (p === null ? '' : `${p > 0 ? '+' : ''}${p}`);

function safeFilePart(text: string): string {
  return text.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'item';
}

const PRIORITY: Record<string, string> = { CRITICAL: 'Critical', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };
const STATUS: Record<string, string> = {
  NOT_STARTED: 'Not started', IN_PROGRESS: 'In progress', PENDING: 'Pending', ON_HOLD: 'On hold', COMPLETED: 'Completed',
  OVERDUE: 'Overdue', SLA_OVERDUE: 'SLA overdue', REQUIRES_ATTENTION: 'Requires attention', UNMAPPED: 'Unmapped status',
};
const PHASE: Record<string, string> = { REACHED: 'EOS reached', IMMEDIATE: 'Immediate action', MEDIUM_TERM: 'Medium-term preparation', LONG_TERM: 'Long-term preparation', MONITOR: 'Monitor', NO_DATE: 'No EOS date' };
const MITIGATION: Record<string, string> = { UPGRADE: 'Upgrade', MANAGE: 'Extend / Manage', TERMINATE: 'Terminate', UNDECIDED: 'Undecided' };
const CATEGORY_PAGE: Record<string, string> = { OS: 'EOS Operating System', DB: 'EOS DB', HW: 'EOS Hardware' };
const CATEGORY_LABEL: Record<string, string> = { OS: 'Operating System', DB: 'Database', HW: 'Hardware' };
const SLA_STATUS: Record<string, string> = { PASSED: 'SLA overdue', WITHIN_30: 'Due within 30 days', LATER: 'Due later', NO_DATE: 'No SLA date', RESOLVED: 'Completed' };
const SEVERITY: Record<string, string> = { high: 'High', medium: 'Medium', low: 'Low', info: 'Info' };

const label = (map: Record<string, string>, v: string | null | undefined) => (v ? (map[v] ?? v) : null);
/** As the page's MitigationLabel: the sheet's own text when it says something else. */
const mitigationText = (type: string | null | undefined, raw: string | null | undefined) =>
  !type || type === 'UNDECIDED' ? (raw || 'Undecided') : raw && raw !== MITIGATION[type] ? raw : MITIGATION[type];

function meta(req: Request): [string, string][] {
  const user = currentUser(req);
  return [
    ['Generated', fmtDateTime(new Date()) ?? ''],
    ['Generated by', `${user.fullName} (${user.roleName})`],
  ];
}

/** Score reasons "Label (+15)" as on the page: one row per reason, the score and priority last. */
function reasonsTable(reasons: { label: string; points: number | null }[], score: number, priority: string, empty: string): Block {
  return {
    kind: 'table',
    label: `Why this priority — score ${score}, ${label(PRIORITY, priority)}`,
    sheet: 'Why this priority',
    headers: ['Points', 'Reason'],
    widths: [40, '*'],
    rows: reasons.map((r) => [pointsText(r.points), r.label]),
    empty,
  };
}

function keyDates(points: { date: string; label: string }[]): Block {
  return {
    kind: 'table',
    label: 'Key dates',
    sheet: 'Key dates',
    headers: ['Date', 'Event'],
    widths: [80, '*'],
    rows: [...points].sort((a, b) => a.date.localeCompare(b.date)).map((p) => [fmtDate(p.date), p.label]),
    empty: 'No dates to place on the timeline.',
  };
}

function teamNotesTable(notes: { createdAt: Date; author: string; priority: string | null; status: string | null; body: string }[], statusLabels: Record<string, string>): Block {
  return {
    kind: 'table',
    label: 'Team notes',
    sheet: 'Team notes',
    headers: ['Written', 'By', 'Priority · status then', 'Note'],
    widths: [72, 72, 78, '*'],
    rows: notes.map((n) => [fmtDateTime(n.createdAt), n.author, joinParts(label(PRIORITY, n.priority), label(statusLabels, n.status)), n.body]),
    empty: 'No notes yet.',
  };
}

// ---------------------------------------------------------------------------
// EOS record
// ---------------------------------------------------------------------------
const FIELD_LABEL: Record<string, string> = {
  targetDate: 'Timeline', timeline: 'Timeline', status: 'Status', mitigationType: 'Mitigation', tindakLanjutRaw: 'Tindak Lanjut', tindakLanjut: 'Tindak Lanjut',
  remark: 'Remark', escalationTrigger: 'Escalation trigger', waktuPelaporanTindakLanjut: 'Waktu Pelaporan', responsiblePic: 'Responsible PIC',
  responsibleTeam: 'Responsible team', title: 'Title', summaryStatus: 'Summary Status',
};

function eosHistoryRows(entries: RecordDetail['history']): Cell[][] {
  const groups: RecordDetail['history'][] = [];
  for (const e of entries) {
    const last = groups[groups.length - 1];
    if (last && last[0].changeSetId === e.changeSetId) last.push(e);
    else groups.push([e]);
  }
  const fmt = (x: RecordDetail['history'][number], v: string | null) => {
    if (v === null) return 'empty';
    const cut = (s: string) => (s.length > 300 ? `${s.slice(0, 300)}…` : s);
    if (x.changeType === 'RECORD_EDITED') return /^\d{4}-\d{2}-\d{2}$/.test(v) ? (fmtDate(v) ?? v) : cut(v);
    if (x.fieldName === 'status' && STATUS[v]) return STATUS[v];
    if (x.fieldName === 'mitigationType' && MITIGATION[v]) return MITIGATION[v];
    if (x.fieldName === 'targetDate' || x.fieldName === 'timeline') return fmtDate(v) ?? v;
    return cut(v);
  };
  return groups.map((g) => {
    const h = g[0];
    const what = joinParts(
      h.changeType === 'IMPORTED' && `Import${h.importBatchId ? ` #${h.importBatchId}` : ''}`,
      h.changeType === 'RECORD_EDITED' && 'Record edited',
      h.actionTitle && h.actionTitle !== 'EOS follow-up' ? `${h.actionTitle}${h.actionDeleted ? ' (deleted)' : ''}` : null,
    );
    const lines = g.filter((x) => x.fieldName).map((x) => `${x.fieldLabel ?? FIELD_LABEL[x.fieldName!] ?? x.fieldName}: ${fmt(x, x.oldValue)} → ${fmt(x, x.newValue)}`);
    if ((h.changeType === 'CREATED' || h.changeType === 'IMPORTED') && g.every((x) => !x.fieldName) && h.note) lines.push(h.note);
    if (h.changeType === 'DELETED') lines.push('Action deleted');
    const note = g.find((x) => x.note)?.note;
    const quoted = note && h.changeType !== 'CREATED' && h.changeType !== 'IMPORTED' ? `“${note}”` : null;
    return [fmtDateTime(h.changedAt), h.changedBy, joinParts(what) ?? 'Follow-up', [...lines, quoted].filter(Boolean).join('\n') || null];
  });
}

function eosReport(d: RecordDetail, req: Request): DetailReport {
  const todayIso = todayUtc().toISOString().slice(0, 10);
  const r = d.record;
  const rec = d.recommendation;
  const advice = 'nextStep' in rec ? rec : null;
  const primary = d.actions.find((a) => a.isPrimary);
  const ip = d.asset.ipAddressNormalized ?? d.asset.ipAddress;
  const title = d.asset.assetName ?? ip ?? r.serialNumber ?? `Record #${d.id}`;
  const subject = d.category === 'OS' ? d.os?.osNormalized : d.category === 'DB' ? d.db?.dbName : [r.hardwareVendor, r.hardwareModel].filter(Boolean).join(' ');
  const eosLabel = `EOS ${d.category} Date`;

  const tiles: Tile[] = [
    { label: eosLabel, value: fmtDate(r.eosDate), sub: joinParts(relDays(rec.daysToEos), d.hwModelRef && 'From model reference'), danger: rec.daysToEos !== null && rec.daysToEos < 0 },
    { label: 'Priority', value: label(PRIORITY, rec.priority), sub: `Score ${rec.score} / 100` },
    { label: 'Phase', value: label(PHASE, rec.phase) },
    { label: 'Action status', value: label(STATUS, d.displayStatus), sub: primary?.sourceStatus ? `Workbook: “${primary.sourceStatus}”` : null, danger: d.displayStatus === 'OVERDUE' },
    { label: 'Decision (Tindak Lanjut)', value: MITIGATION[rec.recommendedAction] ?? rec.recommendedAction, sub: rec.hasActionPlan ? 'Action plan recorded' : 'No complete action plan' },
    { label: 'Timeline', value: fmtDate(primary?.targetDate), sub: rec.isOverdue ? 'Overdue' : primary?.targetDate ? 'Recorded in workbook' : 'Not recorded', danger: rec.isOverdue },
  ];

  const sections: Section[] = [];

  if (advice) {
    const startPassed = advice.suggestedStartDate && advice.suggestedStartDate < todayIso && rec.phase !== 'REACHED' && d.displayStatus !== 'COMPLETED';
    sections.push({
      title: 'Recommended mitigation',
      description: 'Deterministic rules with configurable thresholds — every point in the score is listed below.',
      blocks: [
        { kind: 'text', text: advice.nextStep },
        {
          kind: 'kv',
          items: [
            ['Decision (Tindak Lanjut)', MITIGATION[rec.recommendedAction] ?? rec.recommendedAction],
            ['Suggested action start', joinParts(fmtDate(advice.suggestedStartDate), startPassed && 'Start overdue: the suggested start has passed and work has not started')],
            ['Recommended completion target', advice.recommendedTargetDate ? fmtDate(advice.recommendedTargetDate) : rec.phase === 'REACHED' ? 'As soon as possible' : null],
          ],
        },
        reasonsTable(
          advice.reasons.map((reason) => {
            const m = reason.match(/^(.*) \(([+-]\d+)\)$/);
            return m ? { label: m[1], points: Number(m[2]) } : { label: reason, points: null };
          }),
          rec.score,
          rec.priority,
          'No points.',
        ),
      ],
    });
  }

  const points: { date: string; label: string }[] = [];
  if (advice?.suggestedStartDate) points.push({ date: advice.suggestedStartDate, label: 'Suggested start' });
  for (const a of d.actions) if (a.targetDate) points.push({ date: a.targetDate, label: a.isPrimary ? 'Timeline' : (a.title ?? 'Action target') });
  if (r.eosDate) points.push({ date: r.eosDate, label: eosLabel });
  points.push({ date: todayIso, label: 'Today' });
  sections.push({
    title: 'Action timeline',
    blocks: [
      keyDates(points),
      ...d.actions.map((a): Block => {
        const overdue = a.status !== 'COMPLETED' && a.targetDate && a.targetDate < todayIso;
        const display = a.status === 'COMPLETED' ? 'COMPLETED' : overdue ? 'OVERDUE' : a.status;
        const days = daysFromToday(a.targetDate, todayIso);
        return {
          kind: 'kv',
          label: `${a.isPrimary ? 'EOS follow-up (from workbook)' : (a.title ?? 'Action')}`,
          items: [
            ['Status', label(STATUS, display)],
            ['Mitigation', mitigationText(a.mitigationType, a.tindakLanjutRaw)],
            ['Target', a.targetDate ? joinParts(fmtDate(a.targetDate), a.status !== 'COMPLETED' && relDays(days)) : 'Not set'],
            ...(a.sourceStatus ? [['Workbook status', a.sourceStatus] as [string, Cell]] : []),
            ...(a.responsiblePic || a.responsibleTeam ? [['Responsible', joinParts(a.responsiblePic, a.responsibleTeam)] as [string, Cell]] : []),
            ['Remark', a.remark],
            ['Last updated', joinParts(fmtDateTime(a.updatedAt), a.updatedByName, a.historyCount ? `${a.historyCount} ${a.historyCount === 1 ? 'change' : 'changes'}` : null)],
          ],
        };
      }),
    ],
  });

  sections.push({
    title: 'Risk assessment if no action is taken',
    blocks: [
      { kind: 'bullets', label: 'Facts recorded for this asset', items: d.risk.facts.map((f) => `[${SEVERITY[f.severity] ?? f.severity}] ${f.text}`) },
      { kind: 'bullets', label: `General risks for an unsupported ${d.category === 'OS' ? 'operating system' : d.category === 'DB' ? 'database' : 'hardware platform'}`, items: d.risk.general },
      ...(d.risk.mitigationNote ? [{ kind: 'text', text: d.risk.mitigationNote } as Block] : []),
      { kind: 'text', text: d.risk.disclaimer, muted: true },
    ],
  });

  sections.push({
    title: 'Monitoring history',
    description: 'Every change to this record and its follow-up: what changed, when, and by whom.',
    blocks: [{ kind: 'table', sheet: 'Monitoring history', headers: ['When', 'By', 'What', 'Change'], widths: [72, 72, 70, '*'], rows: eosHistoryRows(d.history), empty: 'No changes recorded yet.' }],
  });

  sections.push({
    title: 'Remarks and notes',
    blocks: [
      { kind: 'text', label: 'Remark (workbook)', text: primary?.remark ?? null, empty: 'No remark recorded.' },
      ...(d.os ? [{ kind: 'text', label: 'EOS Remarks (workbook)', text: d.os.eosRemarks, empty: 'No EOS remark recorded.' } as Block] : []),
      teamNotesTable(d.notes, STATUS),
    ],
  });

  sections.push({
    title: 'General information',
    blocks: [{
      kind: 'kv',
      items: [
        ['Asset name', d.asset.assetName],
        ['IP address', d.asset.ipAddress],
        ['Normalized IP', d.asset.ipAddressNormalized],
        ['Application', d.application?.name ?? null],
        ['Criticality', r.criticality],
        ['PIC', r.pic],
        ['Support group', r.supportGroup],
        ['System environment', r.systemEnvironment],
      ],
    }],
  });

  sections.push({
    title: 'Infrastructure specifications',
    blocks: [{
      kind: 'kv',
      items: [
        ...(d.os ? [['OS', d.os.osName], ['OS Version', d.os.osVersion]] as [string, Cell][] : []),
        ...(d.db ? [['DB name', d.db.dbName], ['DB technology', d.db.dbTechnology], ['DB version', d.db.dbVersion]] as [string, Cell][] : []),
        ['Hardware vendor', r.hardwareVendor],
        ['Model', r.hardwareModel],
        ['Serial number', r.serialNumber],
        ['Environment', r.environment],
        ['Server location', r.serverLocation],
        ...(d.category === 'OS' ? [['Network type', r.networkType] as [string, Cell]] : []),
      ],
    }],
  });

  sections.push({
    title: 'EOS information',
    blocks: [{
      kind: 'kv',
      items: [
        [eosLabel, fmtDate(r.eosDate)],
        d.hwModelRef ? ['Set by', `Hardware model reference · ${d.hwModelRef.model}`] : ['As written', r.eosDateRaw],
        ['Remaining time', relDays(rec.daysToEos)],
        ...(d.os
          ? ([['Q EOES', d.os.qEoes], ['Q Penyelesaian', d.os.qPenyelesaian], ['EOS Action', d.os.eosAction], ['EOS action target', d.os.eosActionTargetDate]] as [string, Cell][])
          : ([['EOS quarter', r.eosYear && r.eosQuarter ? `Q${r.eosQuarter} ${r.eosYear}` : null]] as [string, Cell][])),
      ],
    }],
  });

  sections.push({
    title: 'EOS classification',
    blocks: [{ kind: 'kv', items: [['Tahun EOS', r.tahunEos], ['Kategori Nota Tahun', r.kategoriNotaTahun], ['EOES/Near', r.eosNearStatus]] }],
  });

  sections.push({
    title: 'Escalation information',
    blocks: [{
      kind: 'kv',
      items: [
        ['Escalation Trigger', primary?.escalationTrigger ?? null],
        ['Waktu Pelaporan', primary?.waktuPelaporanTindakLanjut ?? null],
        ['Summary Status', primary?.sourceStatus ?? null],
        ['Standard status', primary ? label(STATUS, primary.status) : null],
        ...d.snapshots.map((s) => [`Status as of ${fmtDate(s.snapshotDate)}`, s.statusValue] as [string, Cell]),
      ],
    }],
  });

  if (d.related.length > 0) {
    sections.push({
      title: 'Related records',
      description: 'Same asset (exact name + IP match) or same normalized IP.',
      blocks: [{
        kind: 'table',
        sheet: 'Related records',
        headers: ['Category', 'Record', 'Asset / IP', 'Relation', 'EOS date', 'Priority'],
        widths: [62, '*', 110, 52, 58, 46],
        rows: d.related.map((x) => [CATEGORY_LABEL[x.category] ?? x.category, x.label || x.assetName, joinParts(x.assetName, x.ip), x.relation === 'same-asset' ? 'Same asset' : 'Same IP', fmtDate(x.eosDate), label(PRIORITY, x.priority)]),
        empty: '',
      }],
    });
  }

  return {
    kind: `${CATEGORY_PAGE[d.category]} record report`,
    title,
    subtitle: [CATEGORY_LABEL[d.category], subject, ip, d.application?.name].filter((x): x is string => !!x),
    meta: meta(req),
    tiles,
    sections,
    fileBase: `${CATEGORY_PAGE[d.category].replace(/\s+/g, '-')}-Record-${safeFilePart(title)}-${fileStamp()}`,
  };
}

// ---------------------------------------------------------------------------
// Patching finding
// ---------------------------------------------------------------------------
const PATCHING_ACTION_LABEL: Record<string, string> = { PATCHING_CREATE: 'Added', PATCHING_UPDATE: 'Updated', PATCHING_FOLLOW_UP: 'Follow-up updated', PATCHING_DELETE: 'Deleted' };

function patchingReport(d: PatchingDetail, req: Request): DetailReport {
  const todayIso = todayUtc().toISOString().slice(0, 10);
  const rec = d.recommendation;
  const title = d.pluginName ?? d.ipAddress ?? `Finding #${d.id}`;
  const slaDays = daysFromToday(d.slaDue, todayIso);
  const resolved = d.slaStatus === 'RESOLVED';
  const startPassed = !!(d.suggestedStart && d.suggestedStart < todayIso && d.slaStatus !== 'PASSED' && !resolved && (d.actionStatus === 'NOT_STARTED' || d.actionStatus === 'UNMAPPED'));
  const timelineAfterSla = !!(d.timeline && d.slaDue && d.timeline > d.slaDue && d.actionStatus !== 'COMPLETED');
  const timelineMissed = !!(d.timeline && d.timeline < todayIso && !resolved);
  const actionStatusText = PATCHING_ACTION_STATUS_LABEL[d.actionStatus] ?? d.actionStatus;
  const slaDueText = d.slaDue ? fmtShort(d.slaDue) : null;

  const tiles: Tile[] = [
    { label: 'Aging Status', value: d.agingStatus, sub: d.slaCiso !== null ? `SLA CISO ${d.slaCiso} days` : null, danger: d.agingStatus?.trim().toLowerCase() === 'overdue' },
    { label: 'SLA due · app', value: slaDueText, sub: d.slaDue ? `${SLA_STATUS[d.slaStatus] ?? d.slaStatus} · ${relDays(slaDays)}` : 'First Seen or SLA CISO is empty', danger: d.slaStatus === 'PASSED' },
    { label: 'Tindak Lanjut', value: d.tindakLanjut, sub: joinParts(d.timeline && `Timeline ${fmtShort(d.timeline)}`, d.countDays !== null && `Count Days ${d.countDays}`) },
    { label: 'Priority · app', value: PATCHING_PRIORITY_LABEL[d.priority] ?? d.priority, sub: joinParts(`Score ${d.priorityScore}`, d.priorityCiso) },
    { label: 'Action status · app', value: actionStatusText, sub: `Status ${d.status || DASH} · DAC ${d.dac || DASH}`, danger: d.actionStatus === 'SLA_OVERDUE' || d.actionStatus === 'OVERDUE' },
  ];

  const sections: Section[] = [];
  if (rec) {
    const hostOpen = d.sameHost.filter((f) => f.slaStatus !== 'RESOLVED').length + (resolved ? 0 : 1);
    sections.push({
      title: 'Recommended mitigation',
      description: "Rules on this finding's own columns — every point in the score is listed.",
      blocks: [
        { kind: 'text', text: rec.nextSteps[0] ?? null },
        ...(rec.nextSteps.length > 1 ? [{ kind: 'bullets', items: rec.nextSteps.slice(1) } as Block] : []),
        {
          kind: 'kv',
          items: [
            ['Decision (Tindak Lanjut)', d.tindakLanjut ?? 'Not decided'],
            ['Timeline', d.timeline ? joinParts(fmtDate(d.timeline), timelineMissed && 'Timeline missed', timelineAfterSla && 'After the SLA due') : 'Not set'],
            ['SLA due (deadline)', d.slaDue ? joinParts(fmtShort(d.slaDue), !resolved && relDays(slaDays)) : null],
            ['SLA phase', PATCHING_SLA_PHASE_LABEL[d.slaPhase] ?? d.slaPhase],
            ...(!resolved && d.suggestedStart ? [['Suggested start', joinParts(fmtDate(d.suggestedStart), startPassed && 'Start overdue: the suggested start has passed and work has not started')] as [string, Cell]] : []),
            ...(!resolved && d.recommendedFinish ? [['Finish by', `${fmtDate(d.recommendedFinish)} (before the SLA due)`] as [string, Cell]] : []),
          ],
        },
        ...(d.solution ? [{ kind: 'text', label: "Scanner's solution", text: d.solution } as Block] : []),
        reasonsTable(rec.reasons, d.priorityScore, d.priority, 'Completed findings (Status Done) score 0.'),
        ...(d.ipAddressNormalized ? [{ kind: 'text', text: `${hostOpen} open ${hostOpen === 1 ? 'finding' : 'findings'} on ${d.ipAddressNormalized} (see Recommendations → Patching for this host).`, muted: true } as Block] : []),
      ],
    });
  }

  const points: { date: string; label: string }[] = [
    ...(d.firstSeen ? [{ date: d.firstSeen.slice(0, 10), label: 'First Seen' }] : []),
    ...(d.suggestedStart && !resolved ? [{ date: d.suggestedStart, label: 'Suggested start' }] : []),
    ...(d.timeline ? [{ date: d.timeline, label: 'Timeline' }] : []),
    ...(d.recommendedFinish && !resolved ? [{ date: d.recommendedFinish, label: 'Finish by' }] : []),
    ...(d.slaDue ? [{ date: d.slaDue, label: 'SLA due' }] : []),
    { date: todayIso, label: 'Today' },
  ];
  const timelineDays = daysFromToday(d.timeline, todayIso);
  sections.push({
    title: 'Action timeline',
    blocks: [
      keyDates(points),
      {
        kind: 'kv',
        label: `Patching follow-up (${d.provenance.origin === 'MANUAL' ? 'entered in the app' : 'from sheet'})`,
        items: [
          ['Status (app)', actionStatusText],
          ['Tindak Lanjut', d.tindakLanjut ?? 'Not set'],
          ['Target', d.timeline ? joinParts(fmtDate(d.timeline), d.actionStatus !== 'COMPLETED' && relDays(timelineDays)) : 'Not set'],
          ...(d.status ? [['Status', d.status] as [string, Cell]] : []),
          ...(d.dac ? [['DAC', d.dac] as [string, Cell]] : []),
          ['Remark', d.remark],
          ['Note', d.note],
          ['Last updated', joinParts(fmtDateTime(d.provenance.updatedAt), d.provenance.updatedBy, d.history.length ? `${d.history.length} ${d.history.length === 1 ? 'change' : 'changes'}` : null)],
        ],
      },
    ],
  });

  // The sheet's 18 columns in order, as the "Patching sheet" panel.
  const sheetValue = (key: string): Cell => {
    if (key === 'firstSeen') return d.firstSeen ? fmtFirstSeen(d.firstSeen) : d.firstSeenRaw ? `${d.firstSeenRaw} (not a date)` : null;
    if (key === 'timeline') return d.timeline ? fmtShort(d.timeline) : d.timelineRaw ? `${d.timelineRaw} (not a date)` : null;
    const v = (d as unknown as Record<string, unknown>)[key];
    if (v === null || v === undefined || v === '') return null;
    return typeof v === 'number' ? v.toLocaleString('en-US') : String(v);
  };
  sections.push({
    title: 'Patching sheet',
    description: "All columns in the sheet's order.",
    blocks: [{ kind: 'kv', items: [...PATCHING_COLUMN.values()].map((c) => [c.header, sheetValue(c.key)] as [string, Cell]) }],
  });

  sections.push({
    title: 'Other findings on this host',
    description: d.ipAddressNormalized ? `Same IP Address (${d.ipAddressNormalized}).` : undefined,
    blocks: [{
      kind: 'table',
      sheet: 'Other findings on this host',
      headers: ['Plugin Name', 'Priority', 'Action status', 'Tindak Lanjut', 'Aging Status', 'Vuln Status', 'SLA due'],
      widths: ['*', 40, 58, 52, 46, 46, 46],
      rows: d.sameHost.map((f) => [f.pluginName ?? `Finding #${f.id}`, PATCHING_PRIORITY_LABEL[f.priority] ?? f.priority, PATCHING_ACTION_STATUS_LABEL[f.actionStatus] ?? f.actionStatus, f.tindakLanjut, f.agingStatus, f.vulnStatus, fmtShort(f.slaDue)]),
      empty: d.ipAddressNormalized ? 'No other finding on this host.' : 'This finding has no valid IP Address, so other findings cannot be looked up.',
    }],
  });

  sections.push({
    title: 'Remarks and notes',
    blocks: [
      { kind: 'text', label: 'Remark (sheet)', text: d.remark, empty: 'No remark recorded.' },
      { kind: 'text', label: 'Note (sheet)', text: d.note, empty: 'No note recorded.' },
      teamNotesTable(d.notes, { ...STATUS, OVERDUE: 'Timeline missed' }),
    ],
  });

  const fmtChange = (field: string, v: string | null) => {
    if (v === null || v === '') return 'empty';
    if (field === 'timeline' && /^\d{4}-\d{2}-\d{2}/.test(v)) return fmtShort(v.slice(0, 10)) ?? v;
    return v.length > 300 ? `${v.slice(0, 300)}…` : v;
  };
  sections.push({
    title: 'Monitoring history',
    description: 'Every change to this finding and its follow-up: what changed, when, and by whom.',
    blocks: [{
      kind: 'table',
      sheet: 'Monitoring history',
      headers: ['When', 'By', 'What', 'Change'],
      widths: [72, 64, 64, '*'],
      rows: d.history.map((h) => {
        const note = h.changes.find((c) => c.field === 'changeNote')?.newValue;
        const fields = h.action === 'PATCHING_CREATE' ? [] : h.changes.filter((c) => PATCHING_COLUMN.has(c.field));
        const lines = [...fields.map((c) => `${patchingFieldLabel(c.field)}: ${fmtChange(c.field, c.oldValue)} → ${fmtChange(c.field, c.newValue)}`), note ? `“${note}”` : null].filter(Boolean);
        return [fmtDateTime(h.createdAt), h.username ?? 'system', PATCHING_ACTION_LABEL[h.action] ?? h.action, lines.join('\n') || null];
      }),
      empty: `No changes recorded yet${d.provenance.origin === 'IMPORT' ? ' (imports are listed in the audit trail)' : ''}.`,
    }],
  });

  return {
    kind: 'Patching finding report',
    title,
    subtitle: [d.pluginName ? d.ipAddress : null, d.appName, d.pic, d.priorityCiso, d.vulnStatus].filter((x): x is string => !!x),
    meta: meta(req),
    tiles,
    sections,
    fileBase: `Patching-Finding-${safeFilePart(d.ipAddress ?? String(d.id))}-${d.id}-${fileStamp()}`,
  };
}


// ---------------------------------------------------------------------------
// Routes (registered in reports.routes.ts)
// ---------------------------------------------------------------------------
async function send(res: Response, format: 'pdf' | 'xlsx', report: DetailReport) {
  if (format === 'pdf') writeDetailPdf(res, report);
  else await writeDetailWorkbook(res, report);
}

export async function eosRecordReport(req: Request, res: Response) {
  const { id } = parse(idParam, req.params);
  const { format } = parse(formatSchema, req.query);
  const report = eosReport(await loadRecordDetail(id, canSeeRecommendations(req)), req);
  await send(res, format, report);
  await writeAudit(prisma, auditContext(req), { action: 'REPORT_GENERATE', entityType: 'report', entityId: `eos-record:${id}`, summary: `${report.kind}: ${report.title} (${format.toUpperCase()})`.slice(0, 500) });
}

export async function patchingFindingReport(req: Request, res: Response) {
  const { id } = parse(idParam, req.params);
  const { format } = parse(formatSchema, req.query);
  const report = patchingReport(await loadPatchingDetail(id, canSeeRecommendations(req)), req);
  await send(res, format, report);
  await writeAudit(prisma, auditContext(req), { action: 'REPORT_GENERATE', entityType: 'report', entityId: `patching-finding:${id}`, summary: `${report.kind}: ${report.title} (${format.toUpperCase()})`.slice(0, 500) });
}
