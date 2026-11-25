import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronDown, ClipboardCheck, Pencil, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { DefinitionList, ErrorState, Panel } from '@/components/common/states';
import { PatchingFormDialog } from '@/components/patching/PatchingFormDialog';
import { SlaDate } from '@/components/patching/SlaDate';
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
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateShort, formatDateTime, formatNumber, formatRelativeDays } from '@/lib/format';
import { columnLetter, daysUntil } from '@/lib/inventory';
import { findingLabel, formatFirstSeen, PATCHING_FIELDS, PATCHING_HEADER, SLA_STATUS_LABEL, type PatchingDetail } from '@/lib/patching';
import { cn } from '@/lib/utils';

const ORIGIN_LABEL: Record<string, string> = { IMPORT: 'Imported', MANUAL: 'Entered in the app', SEED: 'Demo data' };
const ACTION_LABEL: Record<string, string> = { PATCHING_CREATE: 'Added', PATCHING_UPDATE: 'Updated', PATCHING_FOLLOW_UP: 'Follow-up updated', PATCHING_DELETE: 'Deleted' };

function Tile({ label, children, sub }: { label: string; children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-w-0 px-4 py-3">
      <div className="mb-1 text-xs text-muted-foreground">{label}</div>
      <div className="truncate text-[15px] font-semibold">{children ?? <span className="font-normal text-muted-foreground">—</span>}</div>
      {sub && <div className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</div>}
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
            {d.priorityCisa && <span>· <span className="text-foreground">{d.priorityCisa}</span></span>}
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
        {can('records.edit') && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setUpdatingFollowUp(true)}>
              <ClipboardCheck />
              Update follow-up
            </Button>
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              <Pencil />
              Edit
            </Button>
            <Button variant="outline" size="sm" className="text-sev-critical hover:text-sev-critical" onClick={() => setConfirmDelete(true)}>
              <Trash2 />
              Delete
            </Button>
          </div>
        )}
      </div>

      <div className="mb-5 grid grid-cols-1 divide-y rounded-lg border bg-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x [&>*]:border-border">
        <Tile label="agingStatus" sub={d.slaCisa !== null ? `sla_cisa ${d.slaCisa} days` : undefined}>
          {d.agingStatus && <span className={cn(d.agingStatus.trim().toLowerCase() === 'overdue' && 'text-sev-critical')}>{d.agingStatus}</span>}
        </Tile>
        <Tile label="SLA due · app" sub={d.slaDue ? `${SLA_STATUS_LABEL[d.slaStatus]} · ${formatRelativeDays(daysUntil(d.slaDue))}` : 'First Seen or sla_cisa is empty'}>
          {d.slaDue && <SlaDate date={d.slaDue} status={d.slaStatus} />}
        </Tile>
        <Tile label="Tindak Lanjut" sub={[d.timeline ? `Timeline ${formatDateShort(d.timeline)}` : null, d.countDays !== null ? `Count Days ${d.countDays}` : null].filter(Boolean).join(' · ') || undefined}>
          {d.tindakLanjut}
        </Tile>
        <Tile label="Status · DAC" sub={d.department ? `Department ${d.department}` : undefined}>
          {d.status || d.dac ? [d.status ?? '—', d.dac ?? '—'].join(' · ') : null}
        </Tile>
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
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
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

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="History" bodyClassName="p-0">
          {d.history.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">No changes recorded in the app{d.provenance.origin === 'IMPORT' ? ' (imports are listed in the audit trail)' : ''}.</p>
          ) : (
            <ol className="divide-y">
              {d.history.map((h) => (
                <li key={h.id} className="px-4 py-3 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium">{ACTION_LABEL[h.action] ?? h.action}</span>
                    <span className="num text-xs text-muted-foreground">
                      {formatDateTime(h.createdAt)} · {h.username ?? 'system'}
                    </span>
                  </div>
                  {h.changes.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                      {h.changes.slice(0, 12).map((c, i) => (
                        <li key={i} className="break-words">
                          <span className="text-foreground">{PATCHING_HEADER[c.field] ?? c.field}</span>: {c.oldValue ?? '(blank)'} → {c.newValue ?? '(blank)'}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          )}
        </Panel>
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
      </div>

      {editing && <PatchingFormDialog open onOpenChange={setEditing} row={d} onSaved={() => void q.refetch()} />}
      {updatingFollowUp && <PatchingFormDialog open onOpenChange={setUpdatingFollowUp} row={d} followUp onSaved={() => void q.refetch()} />}
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this finding?</AlertDialogTitle>
            <AlertDialogDescription>
              “{findingLabel(d)}” on {d.ipAddress ?? 'an unknown host'} is removed from Patching. The deletion and the removed values are kept in the audit trail.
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
