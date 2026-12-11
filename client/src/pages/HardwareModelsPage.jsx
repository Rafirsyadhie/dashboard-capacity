import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ChevronRight, Download, Loader2, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { DataTable } from '@/components/common/DataTable';
import { PageHeader } from '@/components/common/states';
import { EndOfSupport, plural, ServerList } from '@/components/hardware-models/parts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, download, errorMessage, toQuery } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatNumber } from '@/lib/format';
import { HW_MODEL_SCOPE, hwModelPath, hwScopeQuery } from '@/lib/hardwareModels';
import { cn } from '@/lib/utils';

const hwRecordsLink = (model) => `/monitoring/hw${toQuery({ q: model })}`;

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

function ModelLink({ m, scope }) {
  return (
    <Link to={hwModelPath(m.modelKey, scope)} className="font-medium text-primary hover:underline">
      {m.model}
    </Link>
  );
}

const RECORD_FILTERS = [
  ['all', 'All'],
  ['has', 'Has EOS record'],
  ['none', 'No EOS record'],
];

/**
 * Hardware model reference. scope 'eos' (from EOS Hardware): models whose servers have an EOS Hardware
 * record. scope 'inventory' (from Inventory → Hardware, 2026-12-11): every model of the physical
 * servers, filterable by whether they have an EOS record.
 */
export function HardwareModelsPage({ scope = 'eos' }) {
  const { can } = useAuth();
  const inventory = scope === 'inventory';
  const q = useQuery({ queryKey: ['hardware-models', 'list', scope], queryFn: () => api.get(`/hardware-models${hwScopeQuery(scope)}`) });
  const [search, setSearch] = useState('');
  const [onlyDifferent, setOnlyDifferent] = useState(false);
  const [recordFilter, setRecordFilter] = useState('all');
  const [open, setOpen] = useState(() => new Set());
  const [exporting, setExporting] = useState(false);
  const toggle = (key) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const data = q.data;
  const differentCount = useMemo(() => (data?.items ?? []).filter((i) => i.eosDates.length > 1).length, [data]);
  const recordCounts = useMemo(() => {
    const has = (data?.items ?? []).filter((i) => i.hasRecord).length;
    return { all: data?.items.length ?? 0, has, none: (data?.items.length ?? 0) - has };
  }, [data]);
  const items = useMemo(() => {
    const needle = search.trim().toLowerCase();
    let all = data?.items ?? [];
    if (onlyDifferent) all = all.filter((i) => i.eosDates.length > 1);
    if (recordFilter !== 'all') all = all.filter((i) => i.hasRecord === (recordFilter === 'has'));
    if (!needle) return all;
    return all.filter((i) =>
      [i.vendor, i.model, i.category, i.generation, i.salesStatus, i.replacement, i.notes, ...i.servers.flatMap((s) => [s.ipAddress, s.hostname, s.application])].join(' ').toLowerCase().includes(needle),
    );
  }, [data, search, onlyDifferent, recordFilter]);
  const narrowed = !!search || onlyDifferent || recordFilter !== 'all';
  const filtered = narrowed && items.length !== data?.items.length;

  async function runExport() {
    setExporting(true);
    try {
      await download(`/hardware-models/export${hwScopeQuery(scope)}`, inventory ? 'hardware-model-eos-inventory.xlsx' : 'hardware-model-eos.xlsx');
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
        eyebrow={
          <Link to={HW_MODEL_SCOPE[scope].from.to} className="hover:text-foreground hover:underline">
            {HW_MODEL_SCOPE[scope].from.label}
          </Link>
        }
        title="Hardware model EOS"
        description={
          inventory
            ? 'Every model of the physical inventory servers, with the EOS date where there is one.'
            : 'Models of the physical inventory servers that have an EOS Hardware record, with the EOS date from those records.'
        }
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
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
          <p>
            <span className="num font-medium text-foreground">{plural(data.items.length, 'model')}</span> from <span className="num">{plural(data.serverCount, 'server')}</span>
            {data.serversWithoutModel > 0 && <> · <span className="num">{plural(data.serversWithoutModel, 'server')}</span> without a model in inventory</>}
          </p>
          {differentCount > 0 && (
            <Button
              size="xs"
              variant="outline"
              aria-pressed={onlyDifferent}
              onClick={() => setOnlyDifferent((v) => !v)}
              className={cn('text-sev-high hover:text-sev-high', onlyDifferent && 'border-sev-high/60 bg-sev-high/10')}
            >
              <AlertTriangle />
              {differentCount === 1 ? '1 model has' : `${formatNumber(differentCount)} models have`} different EOS dates
            </Button>
          )}
          {onlyDifferent && (
            <button type="button" onClick={() => setOnlyDifferent(false)} className="text-xs text-primary hover:underline">
              Show all models
            </button>
          )}
        </div>
      )}

      <div className="rounded-lg border bg-card">
        <div className="flex items-center gap-2 border-b p-3">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search model, vendor or server" className="h-8 pl-8" aria-label="Search hardware models" />
          </div>
          {inventory && data && (
            <div role="group" aria-label="EOS record" className="flex flex-wrap gap-1">
              {RECORD_FILTERS.map(([k, label]) => (
                <Button key={k} size="xs" variant="outline" aria-pressed={recordFilter === k} onClick={() => setRecordFilter(k)} className={cn(recordFilter === k && 'border-primary/50 bg-accent')}>
                  {label}
                  <span className="num text-muted-foreground">{formatNumber(recordCounts[k])}</span>
                </Button>
              ))}
            </div>
          )}
          {filtered && (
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
                <div className="flex items-start gap-1.5">
                  <ExpandButton m={m} open={open.has(m.modelKey)} onToggle={toggle} />
                  <div>
                    <ModelLink m={m} scope={scope} />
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
            { key: 'eos', header: 'EOS HW Date', cell: (m) => <EndOfSupport m={m} typed={inventory} /> },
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
          ]}
          renderExpanded={(m) => (open.has(m.modelKey) ? <ServerList servers={m.servers} /> : null)}
          mobileCard={(m) => (
            <div className="space-y-2">
              <div className="min-w-0">
                <ModelLink m={m} scope={scope} />
                <div className="text-xs text-muted-foreground">
                  {m.vendor ?? 'Vendor not set'}
                  {m.category && <> · {m.category}</>}
                </div>
                <div className="mt-1.5 text-sm">
                  <EndOfSupport m={m} typed={inventory} />
                </div>
                <button type="button" onClick={() => toggle(m.modelKey)} aria-expanded={open.has(m.modelKey)} className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline">
                  <ChevronRight className={cn('size-3.5 transition-transform', open.has(m.modelKey) && 'rotate-90')} />
                  {plural(m.servers.length, 'server')}
                </button>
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
              {narrowed ? 'No model matches.' : inventory ? 'No physical server in inventory has a model yet.' : 'No physical inventory server has an EOS Hardware record yet.'}
            </div>
          }
        />
      </div>
    </>
  );
}
