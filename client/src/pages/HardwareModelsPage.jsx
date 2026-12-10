import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Download, Loader2, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { DataTable } from '@/components/common/DataTable';
import { PageHeader } from '@/components/common/states';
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

const hwRecordsLink = (model) => `/monitoring/hw${toQuery({ q: model })}`;
const plural = (n, word) => `${formatNumber(n)} ${word}${n === 1 ? '' : 's'}`;

/** The date a model shows: its saved date, else the one date its EOS Hardware records carry. */
const shownDate = (m) => m.eosDate ?? (m.sheetDates.length === 1 ? m.sheetDates[0] : null);

function DateLine({ iso }) {
  const days = daysUntil(iso);
  return (
    <>
      <div className="num font-medium">{formatDate(iso)}</div>
      <div className={cn('num text-xs', days !== null && days < 0 ? 'text-sev-critical' : 'text-muted-foreground')}>{formatRelativeDays(days)}</div>
    </>
  );
}

/** Saved date; otherwise the date on the EOS Hardware sheet, several dates, or none. */
function EosCell({ m }) {
  if (m.saved) return <DateLine iso={m.eosDate} />;
  if (m.sheetDates.length > 1) {
    return (
      <div>
        <div className="font-medium text-sev-high">{m.sheetDates.length} dates</div>
        <div className="num text-xs text-muted-foreground">{m.sheetDates.map(formatDate).join(' · ')}</div>
      </div>
    );
  }
  if (m.sheetDates.length === 0) return <span className="text-muted-foreground">No date</span>;
  return (
    <div>
      <DateLine iso={m.sheetDates[0]} />
      <div className="text-xs text-muted-foreground">From the sheet</div>
    </div>
  );
}

const SERVER_COLUMNS = 'sm:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)_7rem]';

/** One value of a server row. On a phone, where there is no header row, its label shows in front of it. */
function ServerField({ label, title, className, children }) {
  return (
    <div className={cn('flex min-w-0 items-baseline gap-2', className)}>
      <span className="w-24 shrink-0 text-muted-foreground sm:sr-only">{label}</span>
      <span className="min-w-0 truncate" title={title}>
        {children}
      </span>
    </div>
  );
}

function ServerList({ servers }) {
  return (
    <div className="space-y-1.5">
      <div className="rounded-md border bg-muted/30 text-xs">
        <div aria-hidden="true" className={cn('hidden gap-x-4 border-b px-3 py-1.5 font-medium text-muted-foreground sm:grid', SERVER_COLUMNS)}>
          <span>IP Address</span>
          <span>Fullname</span>
          <span>Application</span>
          <span className="text-right">EOS HW Date</span>
        </div>
        <ul className="divide-y">
          {servers.map((s) => (
            <li key={`${s.inventoryId}-${s.recordId}`} className={cn('grid gap-x-4 gap-y-0.5 px-3 py-2', SERVER_COLUMNS)}>
              <ServerField label="IP Address">
                <Link to={`/inventory/${s.inventoryId}`} className="num font-medium text-primary hover:underline">
                  {s.ipAddress ?? '—'}
                </Link>
              </ServerField>
              <ServerField label="Fullname" title={s.hostname ?? undefined}>
                {s.hostname ?? <span className="text-muted-foreground">No fullname</span>}
              </ServerField>
              <ServerField label="Application" title={s.application ?? undefined}>
                <span className="text-muted-foreground">{s.application}</span>
              </ServerField>
              <ServerField label="EOS HW Date" className="sm:justify-end">
                <Link to={`/records/${s.recordId}`} className="num text-primary hover:underline">
                  {s.eosDate ? formatDate(s.eosDate) : 'No date'}
                </Link>
              </ServerField>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-xs text-muted-foreground">Click an IP address to open the server in Inventory, or a date to open its EOS Hardware record.</p>
    </div>
  );
}

const NO_CATEGORY = '__none__';
const NEW_CATEGORY = '__new__';

/**
 * Category dropdown. The choices are the categories already used in the reference (nothing is
 * built in); "New category…" switches to a text box, and the new name becomes a choice once saved.
 */
function CategoryField({ id, value, options, onChange }) {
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

function ModelDialog({ item, categories, onClose }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(() => ({ category: item.category ?? '', eosDate: shownDate(item) ?? '', notes: item.notes ?? '' }));
  const [errors, setErrors] = useState({});
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const save = useMutation({
    mutationFn: () => api.put('/hardware-models', { model: item.model, category: form.category.trim() || null, eosDate: form.eosDate, notes: form.notes || null }),
    onSuccess: async (r) => {
      await qc.invalidateQueries();
      toast.success(`${item.model} saved${r.recordsUpdated ? ` · ${plural(r.recordsUpdated, 'EOS Hardware record')} moved to the new date` : ''}`);
      onClose();
    },
    onError: (e) => {
      if (e instanceof ApiError && Array.isArray(e.details)) setErrors(Object.fromEntries(e.details.map((d) => [d.path, d.message])));
      toast.error(formErrorMessage(e));
    },
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Edit {item.model}</DialogTitle>
          <DialogDescription>
            {item.vendor ?? 'Vendor not set'} · vendor and model come from inventory.
          </DialogDescription>
        </DialogHeader>
        <form
          id="hw-model-form"
          className="space-y-3"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.eosDate) {
              setErrors({ eosDate: 'EOS HW Date is required' });
              return;
            }
            setErrors({});
            save.mutate();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
            <div className="space-y-1">
              <Label htmlFor="hm-eos" required>
                EOS HW Date
              </Label>
              <Input id="hm-eos" type="date" value={form.eosDate} onChange={(e) => set('eosDate', e.target.value)} aria-invalid={!!errors.eosDate || undefined} />
              {errors.eosDate && <p className="text-xs text-sev-critical">{errors.eosDate}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="hm-category">Category</Label>
              <CategoryField id="hm-category" value={form.category} options={categories} onChange={(v) => set('category', v)} />
              {errors.category && <p className="text-xs text-sev-critical">{errors.category}</p>}
            </div>
          </div>
          {!item.saved && item.sheetDates.length > 1 && (
            <p className="text-xs text-sev-high">The records of this model have {item.sheetDates.length} dates: {item.sheetDates.map(formatDate).join(', ')}. Choose the right one.</p>
          )}
          <div className="space-y-1">
            <Label htmlFor="hm-notes">Notes</Label>
            <Textarea id="hm-notes" value={form.notes} maxLength={500} rows={2} onChange={(e) => set('notes', e.target.value)} placeholder="Source, e.g. vendor bulletin or contract" />
          </div>
          {errors.model && <p className="text-xs text-sev-critical">{errors.model}</p>}
          {item.recordCount > 0 && (
            <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              {plural(item.recordCount, 'EOS Hardware record')} use{item.recordCount === 1 ? 's' : ''} this model. Their EOS date, priority and recommendation follow this date when you save.
            </p>
          )}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="hw-model-form" disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ExpandButton({ m, open, onToggle }) {
  return (
    <button
      type="button"
      onClick={() => onToggle(m.modelKey)}
      aria-expanded={open}
      aria-label={`${open ? 'Hide' : 'Show'} the servers of ${m.model}`}
      className="-ml-1 mt-0.5 rounded-sm p-0.5 text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <ChevronRight className={cn('size-4 transition-transform', open && 'rotate-90')} />
    </button>
  );
}

export function HardwareModelsPage() {
  const { can } = useAuth();
  const canEdit = can('records.edit');
  const q = useQuery({ queryKey: ['hardware-models'], queryFn: () => api.get('/hardware-models') });
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(() => new Set());
  const [exporting, setExporting] = useState(false);
  const toggle = (key) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const items = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const all = q.data?.items ?? [];
    if (!needle) return all;
    return all.filter((i) => [i.vendor, i.model, i.category, i.notes, ...i.servers.flatMap((s) => [s.ipAddress, s.hostname, s.application])].join(' ').toLowerCase().includes(needle));
  }, [q.data, search]);

  const data = q.data;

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
        description="Models of the physical inventory servers that have an EOS Hardware record; a date saved here sets the EOS date of every EOS Hardware record with that model."
        actions={
          can('reports.export') && (
            <Button size="sm" variant="outline" onClick={runExport} disabled={exporting || !data}>
              {exporting ? <Loader2 className="animate-spin" /> : <Download />}
              Export
            </Button>
          )
        }
      />

      {data && (
        <p className="mb-4 text-sm text-muted-foreground">
          <span className="num font-medium text-foreground">{plural(data.items.length, 'model')}</span> from <span className="num">{plural(data.serverCount, 'server')}</span>
          {data.serversWithoutModel > 0 && <> · <span className="num">{plural(data.serversWithoutModel, 'server')}</span> without a model in inventory</>}
        </p>
      )}

      <div className="rounded-lg border bg-card">
        <div className="flex items-center gap-2 border-b p-3">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search model, vendor or server" className="h-8 pl-8" aria-label="Search hardware models" />
          </div>
          {search && items.length !== data?.items.length && (
            <span className="text-xs text-muted-foreground">
              {items.length} of {data?.items.length}
            </span>
          )}
        </div>
        <DataTable
          minWidth={900}
          columns={[
            {
              key: 'model',
              header: 'Model',
              cell: (m) => (
                <div className="flex items-start gap-1.5">
                  <ExpandButton m={m} open={open.has(m.modelKey)} onToggle={toggle} />
                  <div>
                    <div className="font-medium">{m.model}</div>
                    <div className="text-xs text-muted-foreground">{m.vendor ?? 'Vendor not set'}</div>
                  </div>
                </div>
              ),
            },
            { key: 'category', header: 'Category', cell: (m) => (m.category ? <span>{m.category}</span> : <span className="text-muted-foreground">—</span>) },
            {
              key: 'servers',
              header: 'Servers',
              headClassName: 'text-right',
              className: 'text-right',
              cell: (m) => (
                <button type="button" onClick={() => toggle(m.modelKey)} className="num font-medium text-primary hover:underline">
                  {formatNumber(m.servers.length)}
                </button>
              ),
            },
            { key: 'eos', header: 'EOS HW Date', cell: (m) => <EosCell m={m} /> },
            {
              key: 'records',
              header: 'EOS Hardware records',
              headClassName: 'text-right',
              className: 'text-right',
              cell: (m) => (
                <Link to={hwRecordsLink(m.model)} className="num font-medium text-primary hover:underline">
                  {formatNumber(m.recordCount)}
                </Link>
              ),
            },
            { key: 'notes', header: 'Notes', cell: (m) => (m.notes ? <span className="line-clamp-2 text-xs">{m.notes}</span> : <span className="text-muted-foreground">—</span>) },
            {
              key: 'updated',
              header: 'Last change',
              cell: (m) =>
                m.saved ? (
                  <div className="text-xs">
                    <div className="num">{formatDateTime(m.updatedAt)}</div>
                    <div className="text-muted-foreground">{m.updatedBy ?? (m.origin === 'SEED' ? 'Demo data' : '—')}</div>
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground">Not saved yet</span>
                ),
            },
            ...(canEdit
              ? [
                  {
                    key: 'edit',
                    header: <span className="sr-only">Actions</span>,
                    cell: (m) => (
                      <div className="flex justify-end">
                        <Button variant="outline" size="xs" onClick={() => setEditing(m)}>
                          Edit
                        </Button>
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
          renderExpanded={(m) => (open.has(m.modelKey) ? <ServerList servers={m.servers} /> : null)}
          mobileCard={(m) => (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium">{m.model}</div>
                  <div className="text-xs text-muted-foreground">
                    {m.vendor ?? 'Vendor not set'}
                    {m.category && <> · {m.category}</>}
                  </div>
                  <div className="mt-1.5 text-sm">
                    <EosCell m={m} />
                  </div>
                  <button type="button" onClick={() => toggle(m.modelKey)} aria-expanded={open.has(m.modelKey)} className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline">
                    <ChevronRight className={cn('size-3.5 transition-transform', open.has(m.modelKey) && 'rotate-90')} />
                    {plural(m.servers.length, 'server')}
                  </button>
                </div>
                {canEdit && (
                  <Button variant="outline" size="xs" className="shrink-0" onClick={() => setEditing(m)}>
                    Edit
                  </Button>
                )}
              </div>
              {open.has(m.modelKey) && <ServerList servers={m.servers} />}
            </div>
          )}
          rows={items}
          rowKey={(m) => m.modelKey}
          loading={q.isLoading}
          error={q.error}
          onRetry={() => q.refetch()}
          empty={
            <div className="px-6 py-12 text-center text-sm text-muted-foreground">
              {search ? 'No model matches the search.' : 'No physical inventory server has an EOS Hardware record yet.'}
            </div>
          }
        />
      </div>

      {editing && <ModelDialog item={editing} categories={data?.categories ?? []} onClose={() => setEditing(null)} />}
    </>
  );
}
