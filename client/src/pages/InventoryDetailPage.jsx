import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronDown, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { CategoryTag, PriorityBadge } from '@/components/common/badges';
import { DefinitionColumns, DefinitionList, ErrorState, Panel } from '@/components/common/states';
import { StickyDetailHeader } from '@/components/common/StickyDetailHeader';
import { EosDate } from '@/components/inventory/EosDate';
import { InventoryFormDialog } from '@/components/inventory/InventoryFormDialog';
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
import { formatDate, formatDateTime, formatNumber, formatRelativeDays } from '@/lib/format';
import { hwModelPath } from '@/lib/hardwareModels';
import { daysUntil, EOS_STATUS_LABEL, INVENTORY_FIELDS, INVENTORY_SHEET, rowLabel } from '@/lib/inventory';
import { cn } from '@/lib/utils';

const ORIGIN_LABEL = { IMPORT: 'Imported', MANUAL: 'Entered in the app', SEED: 'Demo data' };
const HEADER_OF = Object.fromEntries(INVENTORY_FIELDS.map((f) => [f.key, f.header]));
const ACTION_LABEL = { INVENTORY_CREATE: 'Added', INVENTORY_UPDATE: 'Updated', INVENTORY_DELETE: 'Deleted' };

function EosTile({ label, date, status, raw, children }) {
  return (
    <div className="min-w-0 px-4 py-3">
      <div className="mb-1 text-xs text-muted-foreground">{label}</div>
      <div className="text-[15px] font-semibold">
        <EosDate date={date} status={status} raw={raw} />
      </div>
      <div className="mt-0.5 truncate text-xs text-muted-foreground lg:stuck:hidden">{date ? `${EOS_STATUS_LABEL[status]} · ${formatRelativeDays(daysUntil(date))}` : children ? null : 'No date'}</div>
      {children && <div className="mt-0.5 truncate text-xs lg:stuck:hidden">{children}</div>}
    </div>
  );
}

export function InventoryDetailPage() {
  const { id } = useParams();
  const itemId = Number(id);
  const location = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { can } = useAuth();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showSource, setShowSource] = useState(false);
  const q = useQuery({ queryKey: ['inventory-item', itemId], queryFn: () => api.get(`/inventory/${itemId}`), enabled: Number.isFinite(itemId) });
  const from = location.state?.from ?? '/inventory/os';
  const remove = useMutation({
    mutationFn: () => api.delete(`/inventory/${itemId}`),
    onSuccess: async () => {
      toast.success('Server removed from the inventory');
      navigate(from);
      await qc.invalidateQueries({ predicate: (x) => String(x.queryKey[0]).startsWith('inventory') });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (q.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-20 w-full" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }
  const d = q.data;
  if (q.error || !d) return <ErrorState error={q.error ?? new Error('Server not found')} onRetry={() => q.refetch()} />;

  const field = (key) => {
    const v = d[key];
    if (v === null || v === undefined || v === '') return null;
    if (key === 'eosOsDate') return formatDate(v);
    if (typeof v === 'number') return formatNumber(v);
    return String(v);
  };
  // The sheet's columns in order.
  const sheetItems = INVENTORY_SHEET.map((f) => ({
    label: f.header,
    value: f.key === 'ipAddress' && d.ipAddress ? <span className="font-mono text-[13px]">{d.ipAddress}</span> : f.key === 'eosOsDate' && !d.eosOsDate && d.eosOsDateRaw ? <span className="italic text-muted-foreground">{d.eosOsDateRaw} (not a date)</span> : field(f.key),
  }));

  return (
    <>
      <StickyDetailHeader>
        <Link to={from} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          Inventory
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4 pb-5">
          <div className="min-w-0">
            <div className="mb-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>Inventory</span>
              {d.serverFunction && <span>· <span className="text-foreground">{d.serverFunction}</span></span>}
              {d.isVirtual && <span>· {d.isVirtual}</span>}
            </div>
            <h1 className="break-all text-[22px] font-semibold leading-tight tracking-[-0.01em]">{rowLabel(d)}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {d.hostname && d.ipAddress && <span className="font-mono">{d.ipAddress}</span>}
              {d.application && <span>{d.application}</span>}
              {d.operatingSystem && <span>{d.operatingSystem}</span>}
            </div>
          </div>
          {can('records.edit') && (
            <div className="flex flex-wrap gap-2">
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

        <div className="grid grid-cols-1 divide-y rounded-lg border bg-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x [&>*]:border-border">
          <EosTile label="EOS OS · app" date={d.eosOs?.date ?? null} status={d.status.eosOs} raw={d.eosOs ? undefined : d.eosOsDateRaw}>
            {d.eosOs?.recordId ? (
              <>
                <Link to={`/records/${d.eosOs.recordId}`} className="text-primary underline-offset-2 hover:underline">
                  {d.eosOs.label ?? `EOS OS record #${d.eosOs.recordId}`}
                </Link>
                {d.eosOsDiffers && <span className="block text-muted-foreground" title="The OS sheet date is used (decided 2026-11-25)">Inventory says {formatDate(d.eosOsDate)}</span>}
              </>
            ) : d.eosOs ? (
              <span className="text-muted-foreground">Not in the OS sheet: the inventory EOS OS Date is used</span>
            ) : (
              <span className="text-muted-foreground">No EOS OS record for this IP and application</span>
            )}
          </EosTile>
          <EosTile label="EOS DB · app" date={d.eosDb?.date ?? null} status={d.status.eosDb}>
            {d.eosDb ? (
              <Link to={`/records/${d.eosDb.recordId}`} className="text-primary underline-offset-2 hover:underline">
                {d.eosDb.label ?? `EOS DB record #${d.eosDb.recordId}`}
              </Link>
            ) : (
              <span className="text-muted-foreground">No EOS DB record for this IP and application</span>
            )}
          </EosTile>
          <EosTile label="EOS Hardware · app" date={d.eosHw?.date ?? null} status={d.status.eosHw}>
            {d.eosHw?.recordId ? (
              <Link to={`/records/${d.eosHw.recordId}`} className="text-primary underline-offset-2 hover:underline">
                {d.eosHw.label ?? `EOS Hardware record #${d.eosHw.recordId}`}
              </Link>
            ) : d.eosHw ? (
              <span className="text-muted-foreground">
                No EOS Hardware record: the EOS date typed for{' '}
                <Link to={hwModelPath(d.eosHw.modelKey, 'inventory')} className="text-primary underline-offset-2 hover:underline">
                  {d.eosHw.label ?? 'the model'}
                </Link>{' '}
                is used
              </span>
            ) : (
              <span className="text-muted-foreground">No EOS Hardware record for this IP and application</span>
            )}
          </EosTile>
          <EosTile label="Nearest EOS · app" date={d.eosNearest} status={d.status.eosNearest} />
        </div>
      </StickyDetailHeader>

      <Panel title="Inventory sheet" description="All columns in the sheet's order. Hostname is derived from Fullname.">
        <DefinitionColumns left={sheetItems.slice(0, 12)} right={sheetItems.slice(12)} />
      </Panel>

      <Panel
        className="mt-4"
        title="EOS records of this server"
        description="EOS OS, DB and Hardware records with the same IP address and the same Application (both must be filled; case is ignored). EOS OS, EOS DB and EOS Hardware above come from the marked records."
        bodyClassName="p-0"
      >
        {d.linked.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            {!d.ipAddressNormalized
              ? 'This server has no valid IP address, so EOS records cannot be looked up.'
              : !d.application?.trim()
                ? 'This server has no Application, so EOS records cannot be looked up.'
                : 'No EOS record has this IP address and application.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Category</th>
                  <th className="px-4 py-2 font-medium">OS / DB / Hardware</th>
                  <th className="px-4 py-2 font-medium">Name in the EOS sheet</th>
                  <th className="px-4 py-2 font-medium">EOS date</th>
                  <th className="px-4 py-2 font-medium">Priority</th>
                  <th className="px-4 py-2 font-medium" />
                </tr>
              </thead>
              <tbody>
                {d.linked.map((r) => (
                  <tr key={r.id} className="cursor-pointer border-t hover:bg-accent/50" onClick={() => navigate(`/records/${r.id}`)}>
                    <td className="px-4 py-2">
                      <CategoryTag category={r.category} />
                    </td>
                    <td className="px-4 py-2">
                      <Link to={`/records/${r.id}`} onClick={(e) => e.stopPropagation()} className="font-medium underline-offset-2 hover:underline">
                        {r.label ?? `Record #${r.id}`}
                      </Link>
                    </td>
                    <td className="max-w-56 truncate px-4 py-2 text-muted-foreground" title={r.assetName ?? undefined}>{r.assetName ?? '—'}</td>
                    <td className="num whitespace-nowrap px-4 py-2">{formatDate(r.eosDate)}</td>
                    <td className="px-4 py-2">
                      <PriorityBadge priority={r.priority} />
                    </td>
                    <td className="px-4 py-2 text-xs text-muted-foreground">{r.usedFor && <span className="rounded-sm bg-primary/10 px-1.5 py-0.5 font-medium text-primary">Used for {r.usedFor}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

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
                        <li key={i}>
                          <span className="text-foreground">{HEADER_OF[c.field] ?? c.field}</span>: {c.oldValue ?? '(blank)'} → {c.newValue ?? '(blank)'}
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
              {showSource && (
                <DefinitionList className="mt-3" items={d.sourceValues.map((s) => ({ label: s.sourceColumn, value: s.rawValue }))} />
              )}
            </div>
          )}
        </Panel>
      </div>

      {editing && <InventoryFormDialog open onOpenChange={setEditing} row={d} onSaved={() => void q.refetch()} />}
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {rowLabel(d)}?</AlertDialogTitle>
            <AlertDialogDescription>
              The server is removed from the inventory. EOS records are not affected. The deletion and the removed values are kept in the audit trail.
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
