import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, ListPlus, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { DataTable } from '@/components/common/DataTable';
import { PageHeader, Panel } from '@/components/common/states';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { api, ApiError, download, errorMessage, toQuery, formErrorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, formatDateTime, formatNumber, formatRelativeDays } from '@/lib/format';
import { daysUntil } from '@/lib/inventory';
import { cn } from '@/lib/utils';

export interface HwModelItem {
  id: number;
  vendor: string | null;
  model: string;
  category: string | null;
  modelKey: string;
  eosDate: string;
  notes: string | null;
  origin: 'IMPORT' | 'MANUAL' | 'SEED';
  recordCount: number;
  updatedAt: string;
  updatedBy: string | null;
}
interface UnmatchedModel {
  model: string;
  vendor: string | null;
  recordCount: number;
  sheetDates: string[];
  recordsWithoutDate: number;
}
export interface HwModelsData {
  items: HwModelItem[];
  /** Categories already in use (the dropdown's choices). */
  categories: string[];
  unmatched: UnmatchedModel[];
  recordsWithoutModel: number;
  hwRecordCount: number;
}

type Draft = { id?: number; vendor: string; model: string; category: string; eosDate: string; notes: string; recordCount: number };

const hwRecordsLink = (model: string) => `/monitoring/hw${toQuery({ q: model })}`;

function EosCell({ iso }: { iso: string }) {
  const days = daysUntil(iso);
  return (
    <div>
      <div className="num font-medium">{formatDate(iso)}</div>
      <div className={cn('num text-xs', days !== null && days < 0 ? 'text-sev-critical' : 'text-muted-foreground')}>{formatRelativeDays(days)}</div>
    </div>
  );
}

const NO_CATEGORY = '__none__';
const NEW_CATEGORY = '__new__';

/**
 * Category dropdown. The choices are the categories already used in the reference (nothing is
 * built in); "New category…" switches to a text box, and the new name becomes a choice once saved.
 */
function CategoryField({ id, value, options, onChange }: { id: string; value: string; options: string[]; onChange: (v: string) => void }) {
  const [typing, setTyping] = useState(() => !!value && !options.includes(value));
  if (typing) {
    return (
      <div className="space-y-1">
        <Input id={id} value={value} maxLength={50} autoFocus onChange={(e) => onChange(e.target.value)} placeholder="e.g. Server, Storage" />
        {options.length > 0 && (
          <button
            type="button"
            className="text-xs text-primary hover:underline"
            onClick={() => {
              setTyping(false);
              if (!options.includes(value)) onChange('');
            }}
          >
            Choose from the list
          </button>
        )}
      </div>
    );
  }
  return (
    <Select
      value={value || NO_CATEGORY}
      onValueChange={(v) => {
        if (v === NEW_CATEGORY) {
          setTyping(true);
          onChange('');
        } else onChange(v === NO_CATEGORY ? '' : v);
      }}
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NO_CATEGORY}>
          <span className="text-muted-foreground">No category</span>
        </SelectItem>
        {options.map((c) => (
          <SelectItem key={c} value={c}>
            {c}
          </SelectItem>
        ))}
        <SelectSeparator />
        <SelectItem value={NEW_CATEGORY}>
          <Plus /> New category…
        </SelectItem>
      </SelectContent>
    </Select>
  );
}

function ModelDialog({ draft, categories, onClose }: { draft: Draft; categories: string[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(draft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: 'vendor' | 'model' | 'category' | 'eosDate' | 'notes', v: string) => setForm((f) => ({ ...f, [k]: v }));
  const save = useMutation({
    mutationFn: () => {
      const body = { vendor: form.vendor || null, model: form.model, category: form.category.trim() || null, eosDate: form.eosDate, notes: form.notes || null };
      return draft.id ? api.patch<{ recordsUpdated: number }>(`/hardware-models/${draft.id}`, body) : api.post<{ recordsUpdated: number }>('/hardware-models', body);
    },
    onSuccess: async (r) => {
      await qc.invalidateQueries();
      const moved = r.recordsUpdated ? ` · ${r.recordsUpdated} EOS Hardware record${r.recordsUpdated === 1 ? '' : 's'} moved to the new date` : '';
      toast.success(`${draft.id ? 'Model updated' : 'Model added'}${moved}`);
      onClose();
    },
    onError: (e) => {
      if (e instanceof ApiError && Array.isArray(e.details)) setErrors(Object.fromEntries((e.details as { path: string; message: string }[]).map((d) => [d.path, d.message])));
      toast.error(formErrorMessage(e));
    },
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{draft.id ? `Edit ${draft.model}` : 'Add hardware model'}</DialogTitle>
          <DialogDescription>
            Model and EOS HW Date are required (marked *). Every EOS Hardware record with this model takes this EOS HW Date. The model is matched without regard to upper/lower case or extra spaces; the vendor is for information only.
          </DialogDescription>
        </DialogHeader>
        <form
          id="hw-model-form"
          className="space-y-3"
          noValidate
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            const missing: Record<string, string> = {};
            if (!form.model.trim()) missing.model = 'Model is required';
            if (!form.eosDate) missing.eosDate = 'EOS HW Date is required';
            setErrors(missing);
            if (Object.keys(missing).length) return;
            save.mutate();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr_1fr]">
            <div className="space-y-1">
              <Label htmlFor="hm-vendor">Vendor</Label>
              <Input id="hm-vendor" value={form.vendor} maxLength={100} onChange={(e) => set('vendor', e.target.value)} placeholder="Dell Inc." />
            </div>
            <div className="space-y-1">
              <Label htmlFor="hm-model" required>
                Model
              </Label>
              <Input id="hm-model" value={form.model} maxLength={150} onChange={(e) => set('model', e.target.value)} placeholder="PowerEdge R740" aria-invalid={!!errors.model || undefined} />
              {errors.model && <p className="text-xs text-sev-critical">{errors.model}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="hm-category">Category</Label>
              <CategoryField id="hm-category" value={form.category} options={categories} onChange={(v) => set('category', v)} />
              {errors.category && <p className="text-xs text-sev-critical">{errors.category}</p>}
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="hm-eos" required>
              EOS HW Date
            </Label>
            <Input id="hm-eos" type="date" value={form.eosDate} onChange={(e) => set('eosDate', e.target.value)} className="w-48" aria-invalid={!!errors.eosDate || undefined} />
            {errors.eosDate && <p className="text-xs text-sev-critical">{errors.eosDate}</p>}
          </div>
          <div className="space-y-1">
            <Label htmlFor="hm-notes">Notes</Label>
            <Textarea id="hm-notes" value={form.notes} maxLength={500} rows={2} onChange={(e) => set('notes', e.target.value)} placeholder="Source, e.g. vendor bulletin or contract" />
          </div>
          {form.recordCount > 0 && (
            <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              {formatNumber(form.recordCount)} EOS Hardware record{form.recordCount === 1 ? '' : 's'} use{form.recordCount === 1 ? 's' : ''} this model. Their EOS date, priority and recommendation follow this date when you save.
            </p>
          )}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="hw-model-form" disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" />}
            {draft.id ? 'Save changes' : 'Add model'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function HardwareModelsPage() {
  const qc = useQueryClient();
  const { can } = useAuth();
  const canEdit = can('records.edit');
  const q = useQuery({ queryKey: ['hardware-models'], queryFn: () => api.get<HwModelsData>('/hardware-models') });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [deleting, setDeleting] = useState<HwModelItem | null>(null);
  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState(false);
  const [confirmBulk, setConfirmBulk] = useState(false);

  const remove = useMutation({
    mutationFn: (m: HwModelItem) => api.delete(`/hardware-models/${m.id}`),
    onSuccess: async (_r, m) => {
      await qc.invalidateQueries();
      toast.success(`${m.model} removed from the reference`);
      setDeleting(null);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const fromRecords = useMutation({
    mutationFn: () => api.post<{ created: number; skipped: number }>('/hardware-models/from-records', {}),
    onSuccess: async (r) => {
      await qc.invalidateQueries();
      toast.success(`${r.created} model${r.created === 1 ? '' : 's'} added${r.skipped ? ` · ${r.skipped} left to review` : ''}`);
      setConfirmBulk(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const items = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const all = q.data?.items ?? [];
    return needle ? all.filter((i) => `${i.vendor ?? ''} ${i.model} ${i.category ?? ''} ${i.notes ?? ''}`.toLowerCase().includes(needle)) : all;
  }, [q.data, search]);

  const data = q.data;
  const covered = data?.items.reduce((n, i) => n + i.recordCount, 0) ?? 0;
  const readyModels = data?.unmatched.filter((u) => u.sheetDates.length === 1 && u.recordsWithoutDate === 0) ?? [];
  const ready = readyModels.length;

  async function runExport() {
    setExporting(true);
    try {
      await download('/hardware-models/export', 'hardware-model-eos.xlsx');
      toast.success('Export downloaded');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow={<Link to="/monitoring/hw" className="hover:text-foreground hover:underline">EOS Hardware</Link>}
        title="Hardware model EOS"
        description="The EOS of a hardware unit follows its model. EOS Hardware records whose model is listed here take its EOS date; records whose model is not listed keep the date from the sheet."
        actions={
          <>
            {can('reports.export') && (
              <Button size="sm" variant="outline" onClick={runExport} disabled={exporting || !data}>
                {exporting ? <Loader2 className="animate-spin" /> : <Download />}
                Export
              </Button>
            )}
            {canEdit && (
              <Button size="sm" onClick={() => setDraft({ vendor: '', model: '', category: '', eosDate: '', notes: '', recordCount: 0 })}>
                <Plus />
                Add model
              </Button>
            )}
          </>
        }
      />

      {data && (
        <p className="mb-4 text-sm text-muted-foreground">
          <span className="num font-medium text-foreground">{formatNumber(data.items.length)}</span> model{data.items.length === 1 ? '' : 's'} in the reference ·{' '}
          <span className="num font-medium text-foreground">{formatNumber(covered)}</span> of <span className="num">{formatNumber(data.hwRecordCount)}</span> EOS Hardware records take their EOS date from it
          {data.recordsWithoutModel > 0 && <> · <span className="num">{formatNumber(data.recordsWithoutModel)}</span> without a model</>}
        </p>
      )}

      <div className="space-y-5">
        <div className="rounded-lg border bg-card">
          <div className="flex items-center gap-2 border-b p-3">
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search vendor, model, category or notes" className="h-8 pl-8" aria-label="Search hardware models" />
            </div>
            {search && items.length !== data?.items.length && (
              <span className="text-xs text-muted-foreground">
                {items.length} of {data?.items.length}
              </span>
            )}
          </div>
          <DataTable
            minWidth={860}
            columns={[
              {
                key: 'model',
                header: 'Model',
                cell: (m) => (
                  <div>
                    <div className="font-medium">{m.model}</div>
                    <div className="text-xs text-muted-foreground">{m.vendor ?? 'Vendor not set'}</div>
                  </div>
                ),
              },
              { key: 'category', header: 'Category', cell: (m) => (m.category ? <span>{m.category}</span> : <span className="text-muted-foreground">—</span>) },
              { key: 'eos', header: 'EOS HW Date', cell: (m) => <EosCell iso={m.eosDate} /> },
              {
                key: 'records',
                header: 'EOS Hardware records',
                headClassName: 'text-right',
                className: 'text-right',
                cell: (m) =>
                  m.recordCount ? (
                    <Link to={hwRecordsLink(m.model)} className="num font-medium text-primary hover:underline">
                      {formatNumber(m.recordCount)}
                    </Link>
                  ) : (
                    <span className="num text-muted-foreground">0</span>
                  ),
              },
              { key: 'notes', header: 'Notes', cell: (m) => (m.notes ? <span className="line-clamp-2 text-xs">{m.notes}</span> : <span className="text-muted-foreground">—</span>) },
              {
                key: 'updated',
                header: 'Last change',
                cell: (m) => (
                  <div className="text-xs">
                    <div className="num">{formatDateTime(m.updatedAt)}</div>
                    <div className="text-muted-foreground">{m.updatedBy ?? (m.origin === 'SEED' ? 'Demo data' : '—')}</div>
                  </div>
                ),
              },
              ...(canEdit
                ? [
                    {
                      key: 'edit',
                      header: <span className="sr-only">Actions</span>,
                      cell: (m: HwModelItem) => (
                        <div className="flex justify-end gap-1.5">
                          <Button variant="outline" size="xs" onClick={() => setDraft({ id: m.id, vendor: m.vendor ?? '', model: m.model, category: m.category ?? '', eosDate: m.eosDate, notes: m.notes ?? '', recordCount: m.recordCount })}>
                            Edit
                          </Button>
                          <Button variant="outline" size="xs" className="text-sev-critical hover:text-sev-critical" onClick={() => setDeleting(m)} aria-label={`Remove ${m.model}`}>
                            <Trash2 />
                          </Button>
                        </div>
                      ),
                    },
                  ]
                : []),
            ]}
            mobileCard={(m) => (
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium">{m.model}</div>
                  <div className="text-xs text-muted-foreground">
                    {m.vendor ?? 'Vendor not set'}
                    {m.category && <> · {m.category}</>}
                  </div>
                  <div className="mt-1.5 text-sm">
                    <span className="num font-medium">{formatDate(m.eosDate)}</span>
                    <span className="num text-xs text-muted-foreground"> · {formatRelativeDays(daysUntil(m.eosDate))}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {m.recordCount ? (
                      <Link to={hwRecordsLink(m.model)} className="text-primary hover:underline">
                        {formatNumber(m.recordCount)} EOS Hardware record{m.recordCount === 1 ? '' : 's'}
                      </Link>
                    ) : (
                      'No EOS Hardware record'
                    )}
                  </div>
                </div>
                {canEdit && (
                  <div className="flex shrink-0 gap-1.5">
                    <Button variant="outline" size="xs" onClick={() => setDraft({ id: m.id, vendor: m.vendor ?? '', model: m.model, category: m.category ?? '', eosDate: m.eosDate, notes: m.notes ?? '', recordCount: m.recordCount })}>
                      Edit
                    </Button>
                    <Button variant="outline" size="xs" className="text-sev-critical hover:text-sev-critical" onClick={() => setDeleting(m)} aria-label={`Remove ${m.model}`}>
                      <Trash2 />
                    </Button>
                  </div>
                )}
              </div>
            )}
            rows={items}
            rowKey={(m) => m.id}
            loading={q.isLoading}
            error={q.error}
            onRetry={() => q.refetch()}
            empty={
              <div className="px-6 py-12 text-center text-sm text-muted-foreground">
                {search ? 'No model matches the search.' : 'No hardware models yet. Add one, or start from the models already on the EOS Hardware records below.'}
              </div>
            }
          />
        </div>

        {data && data.unmatched.length > 0 && (
          <Panel
            title={`Models without reference (${data.unmatched.length})`}
            description="Models on EOS Hardware records that are not in the reference yet. Their records keep the EOS date from the sheet until the model is added."
            actions={
              canEdit &&
              ready > 0 && (
                <Button size="sm" variant="outline" onClick={() => setConfirmBulk(true)}>
                  <ListPlus />
                  Add {ready} with one EOS date
                </Button>
              )
            }
            bodyClassName="p-0"
          >
            <DataTable
              minWidth={640}
              columns={[
                {
                  key: 'model',
                  header: 'Model',
                  cell: (u) => (
                    <div>
                      <div className="font-medium">{u.model}</div>
                      <div className="text-xs text-muted-foreground">{u.vendor ?? 'Vendor not set'}</div>
                    </div>
                  ),
                },
                {
                  key: 'records',
                  header: 'Records',
                  headClassName: 'text-right',
                  className: 'text-right',
                  cell: (u) => (
                    <Link to={hwRecordsLink(u.model)} className="num font-medium text-primary hover:underline">
                      {formatNumber(u.recordCount)}
                    </Link>
                  ),
                },
                {
                  key: 'dates',
                  header: 'EOS HW Date on the records',
                  cell: (u) => (
                    <div className="text-xs">
                      {u.sheetDates.length === 0 ? (
                        <span className="text-muted-foreground">No date</span>
                      ) : (
                        <span className={cn('num', u.sheetDates.length > 1 && 'text-sev-high')}>{u.sheetDates.map(formatDate).join(' · ')}</span>
                      )}
                      {u.sheetDates.length > 1 && <div className="text-muted-foreground">Records disagree; choose the right date</div>}
                      {u.sheetDates.length > 0 && u.recordsWithoutDate > 0 && <div className="text-muted-foreground">{u.recordsWithoutDate} without a date</div>}
                    </div>
                  ),
                },
                ...(canEdit
                  ? [
                      {
                        key: 'add',
                        header: <span className="sr-only">Add</span>,
                        cell: (u: UnmatchedModel) => (
                          <div className="flex justify-end">
                            <Button variant="outline" size="xs" onClick={() => setDraft({ vendor: u.vendor ?? '', model: u.model, category: '', eosDate: u.sheetDates.length === 1 ? u.sheetDates[0] : '', notes: '', recordCount: u.recordCount })}>
                              <Plus />
                              Add
                            </Button>
                          </div>
                        ),
                      },
                    ]
                  : []),
              ]}
              mobileCard={(u) => (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium">{u.model}</div>
                    <div className="text-xs text-muted-foreground">
                      {u.vendor ?? 'Vendor not set'} · {formatNumber(u.recordCount)} record{u.recordCount === 1 ? '' : 's'}
                    </div>
                    <div className={cn('num mt-1 text-xs', u.sheetDates.length > 1 && 'text-sev-high')}>{u.sheetDates.length ? u.sheetDates.map(formatDate).join(' · ') : 'No date'}</div>
                  </div>
                  {canEdit && (
                    <Button variant="outline" size="xs" onClick={() => setDraft({ vendor: u.vendor ?? '', model: u.model, category: '', eosDate: u.sheetDates.length === 1 ? u.sheetDates[0] : '', notes: '', recordCount: u.recordCount })}>
                      <Plus />
                      Add
                    </Button>
                  )}
                </div>
              )}
              rows={data.unmatched}
              rowKey={(u) => u.model}
              loading={false}
            />
          </Panel>
        )}
      </div>

      {draft && <ModelDialog draft={draft} categories={data?.categories ?? []} onClose={() => setDraft(null)} />}
      <AlertDialog open={confirmBulk} onOpenChange={(o) => !fromRecords.isPending && setConfirmBulk(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Add {ready} model{ready === 1 ? '' : 's'} to the reference?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Each model is added with the EOS date its EOS Hardware records already carry. From then on the reference sets the EOS date of these records; check that the dates are right.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="max-h-64 divide-y overflow-y-auto rounded-md border text-sm scrollbar-thin">
            {readyModels.map((u) => (
              <li key={u.model} className="flex items-baseline justify-between gap-3 px-3 py-2">
                <span className="min-w-0">
                  <span className="font-medium">{u.model}</span>
                  {u.vendor && <span className="text-xs text-muted-foreground"> · {u.vendor}</span>}
                </span>
                <span className="num shrink-0">{formatDate(u.sheetDates[0])}</span>
              </li>
            ))}
          </ul>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={fromRecords.isPending}>Cancel</AlertDialogCancel>
            <Button onClick={() => fromRecords.mutate()} disabled={fromRecords.isPending}>
              {fromRecords.isPending && <Loader2 className="animate-spin" />}
              Add {ready} model{ready === 1 ? '' : 's'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={!!deleting} onOpenChange={(o) => !remove.isPending && !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {deleting?.model} from the reference?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.recordCount
                ? `Its ${deleting.recordCount} EOS Hardware record${deleting.recordCount === 1 ? '' : 's'} keep${deleting.recordCount === 1 ? 's' : ''} the current EOS date (${formatDate(deleting.eosDate)}), which can then be edited per record again. `
                : 'No EOS Hardware record uses this model. '}
              The audit log keeps a copy of the entry.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
            <Button variant="destructive" onClick={() => deleting && remove.mutate(deleting)} disabled={remove.isPending}>
              {remove.isPending && <Loader2 className="animate-spin" />}
              Remove model
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
