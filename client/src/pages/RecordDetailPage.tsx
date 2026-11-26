import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronDown, Info, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { CategoryTag, MitigationLabel, PhaseLabel, PriorityBadge, StatusBadge } from '@/components/common/badges';
import { DefinitionList, ErrorState, Panel } from '@/components/common/states';
import { Term } from '@/components/common/Term';
import { ActionDialog } from '@/components/records/ActionDialog';
import { RecordFormDialog } from '@/components/records/RecordFormDialog';
import {
  AlertDialog,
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
import { CATEGORY_PAGE, CATEGORY_PATH, formatDate, formatDateTime, formatRelativeDays, MITIGATION_LABEL, quarterLabel, STATUS_LABEL, type ActionStatus } from '@/lib/format';
import type { ActionItem, HistoryEntry, RecordDetail } from '@/lib/types';
import { cn } from '@/lib/utils';

const FIELD_LABEL: Record<string, string> = {
  targetDate: 'Target date (Timeline)',
  timeline: 'Timeline',
  status: 'Status',
  mitigationType: 'Mitigation',
  tindakLanjutRaw: 'Tindak Lanjut',
  tindakLanjut: 'Tindak Lanjut',
  progressPercent: 'Progress',
  remark: 'Remark',
  escalationTrigger: 'Escalation trigger',
  waktuPelaporanTindakLanjut: 'Waktu Pelaporan',
  responsiblePic: 'Responsible PIC',
  responsibleTeam: 'Responsible team',
  title: 'Title',
  summaryStatus: 'Summary Status',
};

function useFieldHint(detail: RecordDetail | undefined) {
  return (key: string) => detail?.fields.find((f) => f.key === key)?.sourceHeader;
}

function SummaryCell({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0 px-4 py-3', className)}>
      <div className="mb-1 text-xs text-muted-foreground">{label}</div>
      {children}
    </div>
  );
}

function Timeline({ detail }: { detail: RecordDetail }) {
  const today = new Date().toISOString().slice(0, 10);
  const rec = detail.recommendation;
  const eos = detail.record.eosDate as string | null;
  const points: { date: string; label: string; tone: string }[] = [];
  if (rec.suggestedStartDate) points.push({ date: rec.suggestedStartDate, label: 'Suggested start', tone: 'bg-muted-foreground' });
  for (const a of detail.actions) if (a.targetDate) points.push({ date: a.targetDate, label: a.isPrimary ? 'Target (Timeline)' : (a.title ?? 'Action target'), tone: 'bg-st-progress' });
  if (eos) points.push({ date: eos, label: 'EOS date', tone: 'bg-sev-critical' });
  points.push({ date: today, label: 'Today', tone: 'bg-primary' });
  if (points.length < 2) return null;
  const times = points.map((p) => new Date(p.date).getTime());
  const min = Math.min(...times);
  const max = Math.max(...times);
  const span = Math.max(1, max - min);
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div className="mb-5">
      <div className="relative mx-2 h-10">
        <div className="absolute inset-x-0 top-4 h-px bg-border" />
        {points.map((p, i) => (
          <div key={i} className="absolute top-[11px] -translate-x-1/2" style={{ left: `${((new Date(p.date).getTime() - min) / span) * 100}%` }} title={`${p.label}: ${formatDate(p.date)}`}>
            <div className={cn('size-2.5 rounded-full ring-2 ring-card', p.tone, p.label === 'Today' && 'size-3 rounded-sm')} />
          </div>
        ))}
      </div>
      <ol className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
        {sorted.map((p, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className={cn('size-2 shrink-0 rounded-full', p.tone, p.label === 'Today' && 'rounded-[2px]')} />
            <span className="text-muted-foreground">{p.label}</span>
            <span className="num ml-auto font-medium">{formatDate(p.date)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function ActionRow({ a, onEdit, canEdit }: { a: ActionItem; onEdit: () => void; canEdit: boolean }) {
  const today = new Date().toISOString().slice(0, 10);
  const overdue = a.status !== 'COMPLETED' && a.targetDate && a.targetDate < today;
  const display = a.status === 'COMPLETED' ? 'COMPLETED' : overdue ? 'OVERDUE' : a.status === 'UNMAPPED' ? 'UNMAPPED' : a.status;
  return (
    <div className="rounded-md border p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{a.isPrimary ? 'EOS follow-up' : a.title}</span>
            {a.isPrimary && <span className="rounded-sm bg-muted px-1.5 py-px text-[11px] text-muted-foreground">From workbook</span>}
            <StatusBadge status={display as ActionStatus | 'OVERDUE'} />
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            <MitigationLabel type={a.mitigationType} raw={a.tindakLanjutRaw} /> · Target {formatDate(a.targetDate)}
            {a.sourceStatus && <> · Workbook status “{a.sourceStatus}”</>}
          </div>
        </div>
        {canEdit && (
          <Button variant="outline" size="xs" onClick={onEdit}>
            <Pencil />
            {a.isPrimary ? 'Update follow-up' : 'Update'}
          </Button>
        )}
      </div>
      <div className="mt-2.5 flex items-center gap-3">
        <Progress value={a.progressPercent} className="h-1.5 flex-1" aria-label="Progress" />
        <span className="num w-9 text-right text-xs text-muted-foreground">{a.progressPercent}%</span>
      </div>
      {(a.responsiblePic || a.responsibleTeam) && (
        <div className="mt-2 text-xs text-muted-foreground">
          Responsible: <span className="text-foreground">{[a.responsiblePic, a.responsibleTeam].filter(Boolean).join(' · ')}</span>
        </div>
      )}
      {a.remark && <p className="mt-2 whitespace-pre-line text-sm">{a.remark}</p>}
      <div className="mt-2 text-[11px] text-muted-foreground">
        Updated {formatDateTime(a.updatedAt)}
        {a.updatedByName ? ` by ${a.updatedByName}` : ''} · {a.historyCount} history {a.historyCount === 1 ? 'entry' : 'entries'}
      </div>
    </div>
  );
}

function HistoryList({ entries }: { entries: HistoryEntry[] }) {
  if (entries.length === 0) return <p className="text-sm text-muted-foreground">No changes recorded yet.</p>;
  const groups: HistoryEntry[][] = [];
  for (const e of entries) {
    const last = groups[groups.length - 1];
    if (last && last[0].changeSetId === e.changeSetId) last.push(e);
    else groups.push([e]);
  }
  const fmt = (field: string | null, v: string | null) => {
    if (v === null) return <span className="italic text-muted-foreground">empty</span>;
    if (field === 'status' && v in STATUS_LABEL) return STATUS_LABEL[v as keyof typeof STATUS_LABEL];
    if (field === 'mitigationType' && v in MITIGATION_LABEL) return MITIGATION_LABEL[v as keyof typeof MITIGATION_LABEL];
    if (field === 'targetDate' || field === 'timeline') return formatDate(v);
    if (field === 'progressPercent') return `${v}%`;
    return v.length > 120 ? `${v.slice(0, 120)}…` : v;
  };
  return (
    <ol className="relative space-y-4 border-l pl-4">
      {groups.map((g) => {
        const h = g[0];
        const note = g.find((x) => x.note)?.note;
        return (
          <li key={h.changeSetId + h.id} className="relative">
            <span className="absolute -left-[21px] top-1.5 size-2 rounded-full bg-border ring-2 ring-card" />
            <div className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{h.changedBy}</span> · {formatDateTime(h.changedAt)}
              {h.changeType === 'IMPORTED' && <> · import{h.importBatchId ? ` #${h.importBatchId}` : ''}</>}
              {h.actionTitle && h.actionTitle !== 'EOS follow-up' && <> · {h.actionTitle}</>}
            </div>
            <ul className="mt-1 space-y-0.5 text-sm">
              {g
                .filter((x) => x.fieldName)
                .map((x) => (
                  <li key={x.id}>
                    <span className="text-muted-foreground">{FIELD_LABEL[x.fieldName!] ?? x.fieldName}:</span> {fmt(x.fieldName, x.oldValue)} <span className="text-muted-foreground">→</span> {fmt(x.fieldName, x.newValue)}
                  </li>
                ))}
              {h.changeType === 'CREATED' || h.changeType === 'IMPORTED' ? (g.every((x) => !x.fieldName) ? <li className="text-muted-foreground">{h.note}</li> : null) : null}
            </ul>
            {note && h.changeType !== 'CREATED' && h.changeType !== 'IMPORTED' && <p className="mt-1 rounded-sm bg-muted px-2 py-1 text-xs">“{note}”</p>}
          </li>
        );
      })}
    </ol>
  );
}

const SEVERITY_DOT: Record<string, string> = { high: 'bg-sev-critical', medium: 'bg-sev-medium', low: 'bg-sev-low', info: 'bg-muted-foreground' };

function NotesPanel({ detail, canEdit }: { detail: RecordDetail; canEdit: boolean }) {
  const qc = useQueryClient();
  const [body, setBody] = useState('');
  const add = useMutation({
    mutationFn: () => api.post(`/records/${detail.id}/notes`, { body }),
    onSuccess: async () => {
      setBody('');
      await qc.invalidateQueries({ queryKey: ['record', detail.id] });
      toast.success('Note added');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const primary = detail.actions.find((a) => a.isPrimary);
  return (
    <Panel id="notes" title="Remarks and notes">
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-xs text-muted-foreground">Remark (workbook)</div>
            <p className="whitespace-pre-line text-sm">{primary?.remark ?? <span className="text-muted-foreground">No remark recorded.</span>}</p>
          </div>
          {detail.os && (
            <div>
              <div className="mb-1 text-xs text-muted-foreground">EOS_Remarks (workbook)</div>
              <p className="whitespace-pre-line text-sm">{detail.os.eosRemarks ?? <span className="text-muted-foreground">No EOS remark recorded.</span>}</p>
            </div>
          )}
        </div>
        <div className="border-t pt-4">
          <div className="mb-2 text-xs font-medium text-muted-foreground">Team notes</div>
          {detail.notes.length === 0 && <p className="text-sm text-muted-foreground">No notes yet.</p>}
          <ul className="space-y-3">
            {detail.notes.map((n) => (
              <li key={n.id} className="text-sm">
                <div className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{n.author}</span> · {formatDateTime(n.createdAt)}
                </div>
                <p className="mt-0.5 whitespace-pre-line">{n.body}</p>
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
              <Textarea rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Add a note for the team…" aria-label="New note" />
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

export function RecordDetailPage() {
  const { id } = useParams();
  const recordId = Number(id);
  const location = useLocation();
  const { can } = useAuth();
  const [editing, setEditing] = useState(false);
  const [actionDialog, setActionDialog] = useState<{ action?: ActionItem } | null>(null);
  const [showSource, setShowSource] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: () => api.delete(`/records/${recordId}`),
    onSuccess: async () => {
      const back = (location.state as { from?: string } | null)?.from ?? (q.data ? CATEGORY_PATH[q.data.category] : '/');
      setConfirmDelete(false);
      toast.success('Record deleted');
      navigate(back);
      qc.removeQueries({ queryKey: ['record', recordId] });
      await qc.invalidateQueries({ predicate: (x) => x.queryKey[0] !== 'auth' });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const q = useQuery({ queryKey: ['record', recordId], queryFn: () => api.get<RecordDetail>(`/records/${recordId}`), enabled: Number.isFinite(recordId) });
  const d = q.data;
  const hint = useFieldHint(d);

  if (q.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-20 w-full" />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }
  if (q.error || !d) return <ErrorState error={q.error ?? new Error('Record not found')} onRetry={() => q.refetch()} />;

  const from = (location.state as { from?: string } | null)?.from ?? CATEGORY_PATH[d.category];
  const title = d.asset.assetName ?? d.asset.ipAddressNormalized ?? d.asset.ipAddress ?? (d.record.serialNumber as string) ?? `Record #${d.id}`;
  const subject = d.category === 'OS' ? d.os?.osNormalized : d.category === 'DB' ? d.db?.dbName : [d.record.hardwareVendor, d.record.hardwareModel].filter(Boolean).join(' ');
  const rec = d.recommendation;
  const primary = d.actions.find((a) => a.isPrimary);
  const today = new Date().toISOString().slice(0, 10);
  const startPassed = rec.suggestedStartDate && rec.suggestedStartDate < today;
  const r = d.record;
  const ipDiffers = d.asset.ipAddress && d.asset.ipAddressNormalized && d.asset.ipAddress !== d.asset.ipAddressNormalized;

  const initialForm: Record<string, string | null> = {
    assetName: d.asset.assetName,
    // One IP_Address column, as in the sheet: the normalised IP, else the original.
    ipAddress: d.asset.ipAddressNormalized ?? d.asset.ipAddress,
    application: d.application?.name ?? null,
    ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v === null ? null : String(v)])),
    ...(d.os ? Object.fromEntries(Object.entries(d.os).map(([k, v]) => [k, v])) : {}),
    ...(d.db ? { dbName: d.db.dbName } : {}),
    // Follow-up columns, shown read-only in the form.
    tindakLanjut: primary?.tindakLanjutRaw ?? null,
    timeline: primary?.targetDate ?? null,
    remark: primary?.remark ?? null,
    escalationTrigger: primary?.escalationTrigger ?? null,
    waktuPelaporanTindakLanjut: primary?.waktuPelaporanTindakLanjut ?? null,
    summaryStatus: primary?.sourceStatus ?? null,
  };

  return (
    <>
      <Link to={from} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {CATEGORY_PAGE[d.category]}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 pb-5">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <CategoryTag category={d.category} long />
            {subject && <span className="text-foreground">{subject}</span>}
          </div>
          <h1 className="break-all text-[22px] font-semibold leading-tight tracking-[-0.01em]">{title}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {(d.asset.ipAddressNormalized || d.asset.ipAddress) && <span className="font-mono">{d.asset.ipAddressNormalized ?? d.asset.ipAddress}</span>}
            {ipDiffers && <span className="text-xs">original “<span className="font-mono">{d.asset.ipAddress}</span>”</span>}
            {d.application && <span>{d.application.name}</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {can('records.edit') && (
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              <Pencil />
              Edit record
            </Button>
          )}
          {can('records.edit') && (
            <Button variant="outline" size="sm" className="text-sev-critical hover:text-sev-critical" onClick={() => setConfirmDelete(true)}>
              <Trash2 />
              Delete
            </Button>
          )}
          {can('actions.edit') && primary && (
            <Button size="sm" onClick={() => setActionDialog({ action: primary })}>
              Update follow-up
            </Button>
          )}
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 divide-x divide-y rounded-lg border bg-card sm:grid-cols-3 sm:divide-y-0 xl:grid-cols-6 [&>*]:border-border">
        <SummaryCell label={<Term term="EOS">EOS date</Term>}>
          <div className="num text-[17px] font-semibold">{formatDate(r.eosDate as string | null)}</div>
          <div className={cn('num text-xs', rec.daysToEos !== null && rec.daysToEos < 0 ? 'text-sev-critical' : 'text-muted-foreground')}>{formatRelativeDays(rec.daysToEos)}</div>
          {d.hwModelRef && (
            <Link to="/monitoring/hw/models" className="mt-0.5 block truncate text-xs text-primary hover:underline" title={`EOS date set by the hardware model reference (${d.hwModelRef.model})`}>
              From model reference
            </Link>
          )}
        </SummaryCell>
        <SummaryCell label={<Term term="Priority">Priority</Term>}>
          <PriorityBadge priority={rec.priority} className="text-sm" />
          <div className="num mt-0.5 text-xs text-muted-foreground">Score {rec.score} / 100</div>
        </SummaryCell>
        <SummaryCell label={<Term term="Phase">Phase</Term>}>
          <PhaseLabel phase={rec.phase} className="text-sm" />
        </SummaryCell>
        <SummaryCell label="Action status">
          <StatusBadge status={d.displayStatus} />
          {primary?.sourceStatus && <div className="mt-0.5 truncate text-xs text-muted-foreground">Workbook: “{primary.sourceStatus}”</div>}
        </SummaryCell>
        <SummaryCell label="Decision (Tindak Lanjut)">
          <div className="text-sm font-medium">{MITIGATION_LABEL[rec.recommendedAction]}</div>
          <div className="text-xs text-muted-foreground">{rec.hasActionPlan ? 'Action plan recorded' : 'No complete action plan'}</div>
        </SummaryCell>
        <SummaryCell label={<Term term="Timeline">Target date</Term>}>
          <div className="num text-sm font-medium">{formatDate(primary?.targetDate)}</div>
          <div className={cn('text-xs', rec.isOverdue ? 'text-st-overdue' : 'text-muted-foreground')}>{rec.isOverdue ? 'Overdue' : primary?.targetDate ? 'Recorded in workbook' : 'Not recorded'}</div>
        </SummaryCell>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <Panel title="Recommended mitigation" description="Deterministic rules with configurable thresholds — every point in the score is listed below.">
            <p className="text-[15px] leading-relaxed">{rec.nextStep}</p>
            <dl className="mt-4 grid gap-3 border-t pt-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">Decision (Tindak Lanjut)</dt>
                <dd className="mt-0.5 font-medium">{MITIGATION_LABEL[rec.recommendedAction]}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Suggested action start</dt>
                <dd className="num mt-0.5 font-medium">{formatDate(rec.suggestedStartDate)}</dd>
                {startPassed && rec.phase !== 'REACHED' && d.displayStatus !== 'COMPLETED' && <dd className="text-xs text-sev-high">Already passed — start now</dd>}
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Recommended completion target</dt>
                <dd className="num mt-0.5 font-medium">{rec.recommendedTargetDate ? formatDate(rec.recommendedTargetDate) : rec.phase === 'REACHED' ? 'As soon as possible' : '—'}</dd>
              </div>
            </dl>
            <div className="mt-4 border-t pt-4">
              <h3 className="mb-2 text-xs font-semibold text-muted-foreground">Why this priority</h3>
              <ul className="space-y-1.5 text-sm">
                {rec.reasons.map((reason, i) => {
                  const m = reason.match(/^(.*) \(([+-]\d+)\)$/);
                  return (
                    <li key={i} className="flex items-baseline justify-between gap-4">
                      <span>{m ? m[1] : reason}</span>
                      {m && <span className={cn('num shrink-0 text-xs font-medium', m[2].startsWith('-') ? 'text-sev-low' : 'text-muted-foreground')}>{m[2]}</span>}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-[11px] text-muted-foreground">Rules version {rec.rulesVersion}. Thresholds are configurable in Settings and are not company policy.</p>
            </div>
          </Panel>

          <Panel
            title="Action timeline"
            actions={
              can('actions.edit') && (
                <Button variant="outline" size="xs" onClick={() => setActionDialog({})}>
                  <Plus />
                  Add action
                </Button>
              )
            }
          >
            <Timeline detail={d} />
            <div className="space-y-3">
              {d.actions.map((a) => (
                <ActionRow key={a.id} a={a} canEdit={can('actions.edit')} onEdit={() => setActionDialog({ action: a })} />
              ))}
            </div>
          </Panel>

          <Panel title="Risk assessment if no action is taken">
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="mb-2 text-xs font-semibold text-muted-foreground">Facts recorded for this asset</h3>
                <ul className="space-y-2 text-sm">
                  {d.risk.facts.map((f, i) => (
                    <li key={i} className="flex gap-2">
                      <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', SEVERITY_DOT[f.severity])} aria-hidden />
                      <span>
                        <span className="sr-only">{f.severity} — </span>
                        {f.text}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-2 text-xs font-semibold text-muted-foreground">General risks for an unsupported {d.category === 'OS' ? 'operating system' : d.category === 'DB' ? 'database' : 'hardware platform'}</h3>
                <ul className="list-disc space-y-1.5 pl-4 text-sm marker:text-muted-foreground">
                  {d.risk.general.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
                {d.risk.mitigationNote && <p className="mt-3 text-sm">{d.risk.mitigationNote}</p>}
              </div>
            </div>
            <p className="mt-4 flex gap-2 border-t pt-3 text-xs text-muted-foreground">
              <Info className="mt-px size-3.5 shrink-0" />
              {d.risk.disclaimer}
            </p>
          </Panel>

          <Panel title="Monitoring history" description="Every change to follow-up actions: what changed, when, and by whom.">
            <HistoryList entries={d.history} />
          </Panel>

          <NotesPanel detail={d} canEdit={can('records.edit')} />
        </div>

        <aside className="min-w-0 space-y-5">
          <Panel title="General information">
            <DefinitionList
              items={[
                { label: 'Asset name', value: d.asset.assetName, hint: hint('assetName') },
                { label: 'IP address', value: d.asset.ipAddress && <span className="font-mono">{d.asset.ipAddress}</span>, hint: 'IP_Address (original)' },
                { label: <Term term="Normalized IP">Normalized IP</Term>, value: d.asset.ipAddressNormalized && <span className="font-mono">{d.asset.ipAddressNormalized}</span> },
                { label: 'Application', value: d.application?.name },
                { label: 'Criticality', value: r.criticality, hint: 'Critical' },
                { label: 'PIC', value: r.pic },
                { label: 'Support group', value: r.supportGroup },
                { label: 'System environment', value: r.systemEnvironment, hint: 'SystemEnvironment' },
              ]}
            />
          </Panel>

          <Panel title="Infrastructure specifications">
            <DefinitionList
              items={[
                ...(d.os
                  ? [
                      { label: 'OS', value: d.os.osName, hint: 'OS' },
                      { label: 'OS Version', value: d.os.osVersion, hint: 'OS Version' },
                    ]
                  : []),
                ...(d.db
                  ? [
                      { label: 'DB name', value: d.db.dbName, hint: 'DB Name' },
                      { label: 'DB technology', value: d.db.dbTechnology, hint: 'Derived from DB Name' },
                      { label: 'DB version', value: d.db.dbVersion, hint: 'Derived from DB Name' },
                    ]
                  : []),
                { label: 'Hardware vendor', value: r.hardwareVendor },
                { label: 'Model', value: r.hardwareModel },
                { label: 'Serial number', value: r.serialNumber && <span className="break-all font-mono text-xs">{r.serialNumber}</span> },
                { label: 'Environment', value: r.environment },
                { label: 'Server location', value: r.serverLocation, hint: 'Lokasi Server' },
                ...(d.category === 'OS' ? [{ label: 'Network type', value: r.networkType, hint: 'Jenis Jaringan' }] : []),
              ]}
            />
          </Panel>

          <Panel title="EOS information">
            <DefinitionList
              items={[
                { label: 'EOS date', value: formatDate(r.eosDate as string | null), hint: hint('eosDate') },
                ...(d.hwModelRef
                  ? [
                      {
                        label: 'Set by',
                        value: (
                          <Link to="/monitoring/hw/models" className="text-primary hover:underline">
                            Hardware model reference · {d.hwModelRef.model}
                          </Link>
                        ),
                        hint: 'The EOS of a hardware unit follows its model',
                      },
                    ]
                  : [{ label: 'As written', value: r.eosDateRaw, hint: 'Original cell text' }]),
                { label: 'Remaining time', value: formatRelativeDays(rec.daysToEos) },
                ...(d.os
                  ? [
                      { label: <Term term="Q EOES" />, value: d.os.qEoes },
                      { label: <Term term="Q Penyelesaian" />, value: d.os.qPenyelesaian },
                      { label: 'EOS_Action', value: d.os.eosAction },
                      { label: 'EOS action target', value: d.os.eosActionTargetDate, hint: 'EOSActionTargetDate' },
                    ]
                  : [{ label: 'EOS quarter', value: quarterLabel(r.eosYear as number | null, r.eosQuarter as number | null) }]),
              ]}
            />
          </Panel>

          <Panel title="EOS classification">
            <DefinitionList
              items={[
                { label: <Term term="Tahun EOS" />, value: r.tahunEos },
                { label: <Term term="Kategori Nota Tahun" />, value: r.kategoriNotaTahun },
                { label: 'EOES/Near', value: r.eosNearStatus },
              ]}
            />
          </Panel>

          <Panel title="Escalation information">
            <DefinitionList
              items={[
                { label: <Term term="Escalation Trigger" />, value: primary?.escalationTrigger },
                { label: <Term term="Waktu Pelaporan Tindak Lanjut">Waktu Pelaporan</Term>, value: primary?.waktuPelaporanTindakLanjut },
                { label: <Term term="Summary Status" />, value: primary?.sourceStatus },
                { label: 'Standard status', value: primary ? STATUS_LABEL[primary.status === 'UNMAPPED' ? 'UNMAPPED' : primary.status] : null },
                ...d.snapshots.map((s) => ({
                  label: <span title={s.sourceColumn}>Status as of {formatDate(s.snapshotDate)}</span>,
                  value: s.statusValue,
                  hint: s.sourceColumn,
                })),
              ]}
            />
          </Panel>

          {d.related.length > 0 && (
            <Panel title="Related records" description="Same asset (exact name + IP match) or same normalized IP.">
              <ul className="space-y-2">
                {d.related.map((x) => (
                  <li key={x.id}>
                    <Link to={`/records/${x.id}`} state={{ from }} className="flex items-center gap-2 rounded-md p-1.5 text-sm hover:bg-accent">
                      <CategoryTag category={x.category} />
                      <span className="min-w-0 flex-1 truncate">{x.label ?? x.assetName}</span>
                      <span className="text-[11px] text-muted-foreground">{x.relation === 'same-asset' ? 'same asset' : 'same IP'}</span>
                      <PriorityBadge priority={x.priority} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel title="Source and provenance">
            <DefinitionList
              items={[
                { label: 'Origin', value: { IMPORT: 'Excel import', MANUAL: 'Entered in the app', SEED: 'Dummy development data' }[d.provenance.origin] },
                { label: 'Worksheet / row', value: d.provenance.sourceSheet ? `${d.provenance.sourceSheet}${d.provenance.sourceRowNumber ? `, row ${d.provenance.sourceRowNumber}` : ''}` : null },
                { label: 'Last import', value: d.provenance.lastImportBatch ? `#${d.provenance.lastImportBatch.id} · ${d.provenance.lastImportBatch.fileName}` : null },
                { label: 'Created', value: `${formatDateTime(d.provenance.createdAt)}${d.provenance.createdBy ? ` by ${d.provenance.createdBy}` : ''}` },
                { label: 'Last updated', value: `${formatDateTime(d.provenance.updatedAt)}${d.provenance.updatedBy ? ` by ${d.provenance.updatedBy}` : ''}` },
              ]}
            />
            {d.sourceValues.length > 0 && (
              <div className="mt-4 border-t pt-3">
                <button type="button" onClick={() => setShowSource((s) => !s)} className="flex w-full items-center justify-between text-sm font-medium" aria-expanded={showSource}>
                  Original source values ({d.sourceValues.length} cells)
                  <ChevronDown className={cn('size-4 transition-transform', showSource && 'rotate-180')} />
                </button>
                {showSource && (
                  <dl className="mt-3 space-y-2 text-xs">
                    {d.sourceValues.map((s) => (
                      <div key={s.id}>
                        <dt className="text-muted-foreground">{s.sourceColumn}</dt>
                        <dd className="break-words font-mono">{s.rawValue ?? <span className="font-sans italic text-muted-foreground">empty</span>}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            )}
          </Panel>
        </aside>
      </div>

      {editing && <RecordFormDialog category={d.category} recordId={d.id} initial={initialForm} originalIp={d.asset.ipAddress} open onOpenChange={setEditing} />}
      {actionDialog && <ActionDialog recordId={d.id} action={actionDialog.action} open onOpenChange={(o) => !o && setActionDialog(null)} />}
      <AlertDialog open={confirmDelete} onOpenChange={(o) => !remove.isPending && setConfirmDelete(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this {CATEGORY_PAGE[d.category]} record?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-foreground">{title}</span> is removed together with its follow-up, history, notes and original cells. The audit log keeps a copy of every value. If the same row is in a workbook you import later, it is added again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
            <Button variant="destructive" onClick={() => remove.mutate()} disabled={remove.isPending}>
              {remove.isPending && <Loader2 className="animate-spin" />}
              Delete record
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
