import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronDown, Pencil, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { PriorityBadge, StatusBadge } from '@/components/common/badges';
import { NoteSnapshot } from '@/components/common/NoteSnapshot';
import { DateTimeline, type TimelinePoint } from '@/components/common/DateTimeline';
import { DefinitionList, ErrorState, Panel } from '@/components/common/states';
import { PatchingFollowUpDialog } from '@/components/patching/PatchingFollowUpDialog';
import { PatchingFormDialog } from '@/components/patching/PatchingFormDialog';
import { SlaDate } from '@/components/patching/SlaDate';
import { ScoreReasons } from '@/components/recommendations/ScoreReasons';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, formatDateShort, formatDateTime, formatNumber, formatRelativeDays } from '@/lib/format';
import { columnLetter, daysUntil } from '@/lib/inventory';
import { APP_COLUMN_HINT, findingLabel, formatFirstSeen, PATCHING_FIELDS, PATCHING_HEADER, SLA_PHASE_LABEL, SLA_PHASE_TONE, SLA_STATUS_LABEL, type PatchingDetail } from '@/lib/patching';
import { cn } from '@/lib/utils';

const ORIGIN_LABEL: Record<string, string> = { IMPORT: 'Imported', MANUAL: 'Entered in the app', SEED: 'Demo data' };
const ACTION_LABEL: Record<string, string> = { PATCHING_CREATE: 'Added', PATCHING_UPDATE: 'Updated', PATCHING_FOLLOW_UP: 'Follow-up updated', PATCHING_DELETE: 'Deleted' };

/** Same look as the EOS "Monitoring history": who and when, field old → new, the change note quoted. */
function HistoryList({ entries }: { entries: PatchingDetail['history'] }) {
  const fmt = (field: string, v: string | null) => {
    if (v === null || v === '') return <span className="italic text-muted-foreground">empty</span>;
    if (field === 'timeline' && /^\d{4}-\d{2}-\d{2}/.test(v)) return formatDateShort(v.slice(0, 10));
    return v.length > 120 ? `${v.slice(0, 120)}…` : v;
  };
  return (
    <ol className="relative space-y-4 border-l pl-4">
      {entries.map((h) => {
        const note = h.changes.find((c) => c.field === 'changeNote')?.newValue;
        // Only the sheet columns; the kept raw text of a date (timelineRaw, firstSeenRaw) repeats the column.
        const fields = h.changes.filter((c) => c.field in PATCHING_HEADER);
        return (
          <li key={h.id} className="relative">
            <span className="absolute -left-[21px] top-1.5 size-2 rounded-full bg-border ring-2 ring-card" />
            <div className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{h.username ?? 'system'}</span> · {formatDateTime(h.createdAt)} · {ACTION_LABEL[h.action] ?? h.action}
            </div>
            {fields.length > 0 && h.action !== 'PATCHING_CREATE' && (
              <ul className="mt-1 space-y-0.5 break-words text-sm">
                {fields.map((c, i) => (
                  <li key={i}>
                    <span className="text-muted-foreground">{PATCHING_HEADER[c.field]}:</span> {fmt(c.field, c.oldValue)} <span className="text-muted-foreground">→</span> {fmt(c.field, c.newValue)}
                  </li>
                ))}
              </ul>
            )}
            {note && <p className="mt-1 rounded-sm bg-muted px-2 py-1 text-xs">“{note}”</p>}
          </li>
        );
      })}
    </ol>
  );
}

function Tile({ label, children, sub, hint }: { label: string; children: ReactNode; sub?: ReactNode; hint?: string }) {
  return (
    <div className="min-w-0 px-4 py-3" title={hint}>
      <div className="mb-1 text-xs text-muted-foreground">{label}</div>
      <div className="truncate text-[15px] font-semibold">{children ?? <span className="font-normal text-muted-foreground">—</span>}</div>
      {sub && <div className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

/**
 * "Remarks and notes" under Monitoring history, laid out like the panel on an EOS record (2026-11-27):
 * the sheet's Remark and Note on top, then the Team notes.
 */
function RemarksNotesPanel({ d, canEdit }: { d: PatchingDetail; canEdit: boolean }) {
  const qc = useQueryClient();
  const [body, setBody] = useState('');
  const add = useMutation({
    mutationFn: () => api.post(`/patching/${d.id}/notes`, { body }),
    onSuccess: async () => {
      setBody('');
      await qc.invalidateQueries({ queryKey: ['patching-item', d.id] });
      toast.success('Note added');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Panel title="Remarks and notes">
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-xs text-muted-foreground">Remark (sheet)</div>
            <p className="whitespace-pre-line break-words text-sm">{d.remark ?? <span className="text-muted-foreground">No remark recorded.</span>}</p>
          </div>
          <div>
            <div className="mb-1 text-xs text-muted-foreground">Note (sheet)</div>
            <p className="whitespace-pre-line break-words text-sm">{d.note ?? <span className="text-muted-foreground">No note recorded.</span>}</p>
          </div>
        </div>
        <div className="border-t pt-4">
          <div className="mb-2 text-xs font-medium text-muted-foreground">Team notes</div>
          {d.notes.length === 0 && <p className="text-sm text-muted-foreground">No notes yet.</p>}
          <ul className="space-y-3">
            {d.notes.map((n) => (
              <li key={n.id} className="text-sm">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    <span className="font-medium text-foreground">{n.author}</span> · {formatDateTime(n.createdAt)}
                  </span>
                  <NoteSnapshot priority={n.priority} status={n.status} patching />
                </div>
                <p className="mt-0.5 whitespace-pre-line break-words">{n.body}</p>
              </li>
            ))}
          </ul>
          {canEdit && (
            <form
              className="mt-3 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (body.trim()) add.mutate();
              }}
            >
              <Textarea rows={2} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Add a note for the team…" aria-label="New note" />
              <Button type="submit" size="sm" variant="outline" disabled={!body.trim() || add.isPending}>
                Add note
              </Button>
            </form>
          )}
        </div>
      </div>
    </Panel>
  );
}

/** The follow-up of a finding, laid out like the EOS follow-up card (re-added 2026-11-26 inside the Action timeline). */
function FollowUpCard({ d, canEdit, onEdit }: { d: PatchingDetail; canEdit: boolean; onEdit: () => void }) {
  const changes = d.history.length;
  return (
    <div className="rounded-md border p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">Patching follow-up</span>
            <span className="rounded-sm bg-muted px-1.5 py-px text-[11px] text-muted-foreground">{d.provenance.origin === 'MANUAL' ? 'Entered in the app' : 'From sheet'}</span>
            <StatusBadge status={d.actionStatus} patching />
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            <span className={d.tindakLanjut ? 'text-foreground' : 'text-sev-high'}>{d.tindakLanjut ?? 'No Tindak Lanjut'}</span> · Target {d.timeline ? formatDate(d.timeline) : 'not set'}
            {d.status && <> · Status “{d.status}”</>}
            {d.dac && <> · DAC {d.dac}</>}
          </div>
        </div>
        {canEdit && (
          <Button variant="outline" size="xs" onClick={onEdit}>
            <Pencil />
            Update follow-up
          </Button>
        )}
      </div>
      <div className="mt-2.5 flex items-center gap-3">
        <Progress value={d.progressPercent} className="h-1.5 flex-1" aria-label="Progress" />
        <span className="num w-9 text-right text-xs text-muted-foreground">{d.progressPercent}%</span>
      </div>
      {d.remark && <p className="mt-2 whitespace-pre-line text-sm">{d.remark}</p>}
      {d.note && (
        <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
          <span className="text-xs">Note:</span> {d.note}
        </p>
      )}
      <div className="mt-2 text-[11px] text-muted-foreground">
        Updated {formatDateTime(d.provenance.updatedAt)}
        {d.provenance.updatedBy ? ` by ${d.provenance.updatedBy}` : ''} · {changes} history {changes === 1 ? 'entry' : 'entries'}
      </div>
    </div>
  );
}

export function PatchingDetailPage() {
  const { id } = useParams();
  const itemId = Number(id);
  const location = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { can } = useAuth();
  const [editing, setEditing] = useState(false);
  const [updatingFollowUp, setUpdatingFollowUp] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showSource, setShowSource] = useState(false);
  const q = useQuery({ queryKey: ['patching-item', itemId], queryFn: () => api.get<PatchingDetail>(`/patching/${itemId}`), enabled: Number.isFinite(itemId) });
  const from = (location.state as { from?: string } | null)?.from ?? '/monitoring/patching';
  const remove = useMutation({
    mutationFn: () => api.delete(`/patching/${itemId}`),
    onSuccess: async () => {
      toast.success('Finding deleted');
      navigate(from);
      await qc.invalidateQueries({ predicate: (x) => String(x.queryKey[0]).startsWith('patching') });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (q.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }
  const d = q.data;
  if (q.error || !d) return <ErrorState error={q.error ?? new Error('Finding not found')} onRetry={() => q.refetch()} />;

  const value = (key: keyof PatchingDetail): ReactNode => {
    if (key === 'firstSeen') return d.firstSeen ? formatFirstSeen(d.firstSeen) : d.firstSeenRaw ? <span className="italic text-muted-foreground">{d.firstSeenRaw} (not a date)</span> : null;
    if (key === 'timeline') return d.timeline ? formatDateShort(d.timeline) : d.timelineRaw ? <span className="italic text-muted-foreground">{d.timelineRaw} (not a date)</span> : null;
    if (key === 'ipAddress') return d.ipAddress ? <span className="font-mono text-[13px]">{d.ipAddress}</span> : null;
    const v = d[key] as string | number | null;
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return formatNumber(v);
    return <span className="whitespace-pre-line">{v}</span>;
  };
  // The sheet's columns in order (A–R), each labelled with its column letter.
  const sheetItems = PATCHING_FIELDS.map((f, i) => ({
    label: (
      <span className="inline-flex items-baseline gap-1.5">
        <span className="num w-3.5 shrink-0 text-[11px] text-muted-foreground/70" aria-hidden>
          {columnLetter(i)}
        </span>
        {f.header}
      </span>
    ),
    value: value(f.key),
  }));
  const ipDiffers = d.ipAddress && d.ipAddressNormalized && d.ipAddress !== d.ipAddressNormalized;
  const rec = d.recommendation;
  const timelineAfterSla = !!(d.timeline && d.slaDue && d.timeline > d.slaDue && d.actionStatus !== 'COMPLETED');
  const todayIso = new Date().toISOString().slice(0, 10);
  const startPassed = !!(d.suggestedStart && d.suggestedStart < todayIso && d.slaStatus !== 'PASSED' && d.slaStatus !== 'RESOLVED' && (d.actionStatus === 'NOT_STARTED' || d.actionStatus === 'UNMAPPED'));
  // Open findings on this host, this one included, for the link to the host's recommendation.
  const hostIp = d.ipAddressNormalized;
  const hostOpen = d.sameHost.filter((f) => f.slaStatus !== 'RESOLVED').length + (d.slaStatus !== 'RESOLVED' ? 1 : 0);
  const timelinePoints: TimelinePoint[] = [
    ...(d.firstSeen ? [{ date: d.firstSeen.slice(0, 10), label: 'First Seen', tone: 'bg-muted-foreground' }] : []),
    ...(d.suggestedStart && d.slaStatus !== 'RESOLVED' ? [{ date: d.suggestedStart, label: 'Suggested start', tone: 'bg-foreground' }] : []),
    ...(d.timeline ? [{ date: d.timeline, label: 'Timeline', tone: 'bg-st-progress' }] : []),
    ...(d.recommendedFinish && d.slaStatus !== 'RESOLVED' ? [{ date: d.recommendedFinish, label: 'Finish by', tone: 'bg-blue-600' }] : []),
    ...(d.slaDue ? [{ date: d.slaDue, label: 'SLA due', tone: 'bg-sev-critical' }] : []),
    { date: new Date().toISOString().slice(0, 10), label: 'Today', tone: 'bg-primary', square: true },
  ];

  return (
    <>
      <Link to={from} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Patching
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 pb-5">
        <div className="min-w-0 max-w-4xl">
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>Patching finding</span>
            {d.priorityCiso && <span>· <span className="text-foreground">{d.priorityCiso}</span></span>}
            {d.vulnStatus && <span>· {d.vulnStatus}</span>}
          </div>
          <h1 className="break-words text-[22px] font-semibold leading-tight tracking-[-0.01em]">{findingLabel(d)}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {d.pluginName && d.ipAddress && <span className="font-mono">{d.ipAddressNormalized ?? d.ipAddress}</span>}
            {ipDiffers && <span className="text-xs">original “<span className="font-mono">{d.ipAddress}</span>”</span>}
            {d.appName && <span>{d.appName}</span>}
            {d.pic && <span>{d.pic}</span>}
          </div>
        </div>
        {/* Same buttons, order and permissions as an EOS record. */}
        <div className="flex flex-wrap gap-2">
          {can('records.edit') && (
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              <Pencil />
              Edit finding
            </Button>
          )}
          {can('records.edit') && (
            <Button variant="outline" size="sm" className="text-sev-critical hover:text-sev-critical" onClick={() => setConfirmDelete(true)}>
              <Trash2 />
              Delete
            </Button>
          )}
          {can('actions.edit') && (
            <Button size="sm" onClick={() => setUpdatingFollowUp(true)}>
              Update follow-up
            </Button>
          )}
        </div>
      </div>

      <div className="mb-5 grid grid-cols-1 divide-y rounded-lg border bg-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x [&>*]:border-border">
        <Tile label="agingStatus" sub={d.slaCiso !== null ? `sla_ciso ${d.slaCiso} days` : undefined}>
          {d.agingStatus && <span className={cn(d.agingStatus.trim().toLowerCase() === 'overdue' && 'text-sev-critical')}>{d.agingStatus}</span>}
        </Tile>
        <Tile label="SLA due · app" sub={d.slaDue ? `${SLA_STATUS_LABEL[d.slaStatus]} · ${formatRelativeDays(daysUntil(d.slaDue))}` : 'First Seen or sla_ciso is empty'}>
          {d.slaDue && <SlaDate date={d.slaDue} status={d.slaStatus} />}
        </Tile>
        <Tile label="Tindak Lanjut" sub={[d.timeline ? `Timeline ${formatDateShort(d.timeline)}` : null, d.countDays !== null ? `Count Days ${d.countDays}` : null].filter(Boolean).join(' · ') || undefined}>
          {d.tindakLanjut}
        </Tile>
        <Tile label="Priority · app" hint={APP_COLUMN_HINT.priority} sub={`Score ${d.priorityScore}${d.priorityCiso ? ` · ${d.priorityCiso}` : ''}`}>
          <PriorityBadge priority={d.priority} />
        </Tile>
        <Tile label="Action status · app" hint={APP_COLUMN_HINT.actionStatus} sub={`Status ${d.status || '—'} · DAC ${d.dac || '—'} · Progress ${d.progressPercent}%`}>
          <StatusBadge status={d.actionStatus} patching />
        </Tile>
      </div>

      {/* Recommendation and timeline with the follow-up card, as on an EOS record (2026-11-26).
          Both full width: what to do on the left, why on the right, then the timeline. */}
      {/* Not for viewers (2026-11-30): the server sends no recommendation to them. */}
      {rec && (
      <Panel title="Recommended mitigation" description="Rules on this finding's own columns — every point in the score is listed.">
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <p className="text-[15px] font-medium leading-relaxed">{rec.nextSteps[0]}</p>
            {rec.nextSteps.length > 1 && (
              <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
                {rec.nextSteps.slice(1).map((s) => (
                  <li key={s} className="flex gap-3">
                    <span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-muted-foreground/45" />
                    <span className="leading-5">{s}</span>
                  </li>
                ))}
              </ul>
            )}
            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t pt-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">Decision (Tindak Lanjut)</dt>
                <dd className={cn('mt-1 font-medium', !d.tindakLanjut && 'text-sev-high')}>{d.tindakLanjut ?? 'Not decided'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Timeline</dt>
                <dd className={cn('num mt-1 font-medium', !d.timeline && 'font-normal text-muted-foreground')}>{d.timeline ? formatDate(d.timeline) : 'Not set'}</dd>
                {d.timeline && d.timeline < todayIso && d.slaStatus !== 'RESOLVED' && <dd className="mt-0.5 text-xs text-st-overdue">Timeline missed</dd>}
                {timelineAfterSla && <dd className="mt-0.5 text-xs text-sev-high">After the SLA due</dd>}
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">SLA due (deadline)</dt>
                <dd className="mt-1 font-medium">{d.slaDue ? <SlaDate date={d.slaDue} status={d.slaStatus} /> : '—'}</dd>
                {d.slaDue && d.slaStatus !== 'RESOLVED' && <dd className="mt-0.5 text-xs text-muted-foreground">{formatRelativeDays(daysUntil(d.slaDue))}</dd>}
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">SLA phase</dt>
                <dd className={cn('mt-1 font-medium', SLA_PHASE_TONE[d.slaPhase])}>{SLA_PHASE_LABEL[d.slaPhase]}</dd>
              </div>
              {d.slaStatus !== 'RESOLVED' && d.suggestedStart && (
                <div>
                  <dt className="text-xs text-muted-foreground">Suggested start</dt>
                  <dd className="num mt-1 font-medium">{formatDate(d.suggestedStart)}</dd>
                  {startPassed && <dd className="mt-0.5 text-xs text-sev-high">Start overdue: the suggested start has passed and work has not started</dd>}
                </div>
              )}
              {d.slaStatus !== 'RESOLVED' && d.recommendedFinish && (
                <div>
                  <dt className="text-xs text-muted-foreground">Finish by</dt>
                  <dd className="num mt-1 font-medium">{formatDate(d.recommendedFinish)}</dd>
                  <dd className="mt-0.5 text-xs text-muted-foreground">before the SLA due</dd>
                </div>
              )}
              {d.solution && (
                <div className="col-span-full">
                  <dt className="text-xs text-muted-foreground">Scanner's solution</dt>
                  <dd className="mt-1 whitespace-pre-line leading-relaxed">{d.solution}</dd>
                </div>
              )}
            </dl>
          </div>
          <div className="min-w-0 border-t pt-5 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <h3 className="mb-2 text-xs font-semibold text-muted-foreground">Why this priority</h3>
            {rec.reasons.length > 0 ? (
              <ScoreReasons reasons={rec.reasons} score={d.priorityScore} priority={d.priority} />
            ) : (
              <p className="text-sm text-muted-foreground">Completed findings (Status Done) score 0.</p>
            )}
            {hostIp && (
              <p className="mt-4 text-xs text-muted-foreground">
                {hostOpen} open {hostOpen === 1 ? 'finding' : 'findings'} on {hostIp}.{' '}
                <Link to={`/recommendations/patching?${new URLSearchParams({ ip: hostIp }).toString()}`} className="font-medium text-primary underline-offset-2 hover:underline">
                  See this host's recommendation
                </Link>
              </p>
            )}
            <p className="mt-2 text-[11px] text-muted-foreground">Phases, timing and points are set in Settings → Recommendations → Patching (see Recommendations → Patching → How priorities are calculated).</p>
          </div>
        </div>
      </Panel>
      )}

      <div className={cn(rec ? 'my-4' : 'mb-4')}>
        <Panel title="Action timeline">
          <div className="mb-5">
            {timelinePoints.length > 1 ? (
              <DateTimeline points={timelinePoints} />
            ) : (
              <p className="text-sm text-muted-foreground">First Seen, Timeline and SLA due are empty, so there is nothing to place on the timeline.</p>
            )}
          </div>
          <FollowUpCard d={d} canEdit={can('actions.edit')} onEdit={() => setUpdatingFollowUp(true)} />
        </Panel>
      </div>

      <Panel title="Patching sheet" description="All columns in the sheet's order (A–R).">
        <div className="grid gap-x-10 gap-y-2.5 lg:grid-cols-2">
          <DefinitionList items={sheetItems.slice(0, 10)} />
          <DefinitionList items={sheetItems.slice(10)} />
        </div>
      </Panel>

      <div className="mt-4">
        <Panel title="Other findings on this host" description={d.ipAddressNormalized ? `Same ip (${d.ipAddressNormalized}).` : undefined} bodyClassName="p-0">
          {!d.ipAddressNormalized ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">This finding has no valid ip, so other findings cannot be looked up.</p>
          ) : d.sameHost.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">No other finding on this host.</p>
          ) : (
            <ul className="divide-y">
              {d.sameHost.map((f) => (
                <li key={f.id}>
                  <Link to={`/monitoring/patching/${f.id}`} state={{ from }} className="block px-4 py-2.5 text-sm hover:bg-accent/50">
                    <div className="line-clamp-2 font-medium">{f.pluginName ?? `Finding #${f.id}`}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <PriorityBadge priority={f.priority} />
                      <StatusBadge status={f.actionStatus} patching />
                      {f.tindakLanjut && <span>{f.tindakLanjut}</span>}
                      {f.agingStatus && <span className={cn(f.agingStatus.trim().toLowerCase() === 'overdue' && 'text-sev-critical')}>{f.agingStatus}</span>}
                      {f.vulnStatus && <span>{f.vulnStatus}</span>}
                      <span>
                        SLA due <SlaDate date={f.slaDue} status={f.slaStatus} />
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* Left: Remarks and notes; right: Source, then Monitoring history (swapped 2026-11-30, project owner's layout). */}
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <RemarksNotesPanel d={d} canEdit={can('records.edit')} />
        <div className="space-y-4">
          <Panel title="Source">
            <DefinitionList
              items={[
                { label: 'Origin', value: ORIGIN_LABEL[d.provenance.origin] ?? d.provenance.origin },
                { label: 'Sheet row', value: d.provenance.sourceRowNumber },
                { label: 'Added', value: `${formatDateTime(d.provenance.createdAt)}${d.provenance.createdBy ? ` · ${d.provenance.createdBy}` : ''}` },
                { label: 'Last changed', value: `${formatDateTime(d.provenance.updatedAt)}${d.provenance.updatedBy ? ` · ${d.provenance.updatedBy}` : ''}` },
              ]}
            />
            {d.sourceValues.length > 0 && (
              <div className="mt-4">
                <button type="button" onClick={() => setShowSource((s) => !s)} className="inline-flex items-center gap-1 text-sm text-primary underline-offset-2 hover:underline" aria-expanded={showSource}>
                  <ChevronDown className={cn('size-4 transition-transform', showSource && 'rotate-180')} />
                  Original cells from the sheet ({d.sourceValues.length})
                </button>
                {showSource && <DefinitionList className="mt-3" items={d.sourceValues.map((s) => ({ label: s.sourceColumn, value: s.rawValue }))} />}
              </div>
            )}
          </Panel>
          <Panel title="Monitoring history" description="Every change to this finding and its follow-up: what changed, when, and by whom.">
            {d.history.length === 0 ? (
              <p className="text-sm text-muted-foreground">No changes recorded yet{d.provenance.origin === 'IMPORT' ? ' (imports are listed in the audit trail)' : ''}.</p>
            ) : (
              <HistoryList entries={d.history} />
            )}
          </Panel>
        </div>
      </div>

      {editing && <PatchingFormDialog open onOpenChange={setEditing} row={d} onSaved={() => void q.refetch()} />}
      {updatingFollowUp && <PatchingFollowUpDialog open onOpenChange={setUpdatingFollowUp} row={d} onSaved={() => void q.refetch()} />}
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this finding?</AlertDialogTitle>
            <AlertDialogDescription>
              “{findingLabel(d)}” on {d.ipAddress ?? 'an unknown host'} is removed from Patching together with its team notes. The deletion and the removed values are kept in the audit trail.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => remove.mutate()} disabled={remove.isPending}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
