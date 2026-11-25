import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { FileUp, Plus, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { DataTable, Pagination, type Column } from '@/components/common/DataTable';
import { ExportButton } from '@/components/common/ExportButton';
import { PriorityBadge, StatusBadge } from '@/components/common/badges';
import { FilterBar } from '@/components/common/FilterBar';
import { EmptyState, PageHeader } from '@/components/common/states';
import { PatchingFormDialog } from '@/components/patching/PatchingFormDialog';
import { PatchingImportDialog } from '@/components/patching/PatchingImportDialog';
import { SlaDate } from '@/components/patching/SlaDate';
import { Button } from '@/components/ui/button';
import { api, toQuery } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useUrlFilters } from '@/lib/filters';
import { formatDateShort, formatNumber } from '@/lib/format';
import {
  APP_COLUMN_HINT,
  countOf,
  DEFAULT_SORT,
  defaultDir,
  findingLabel,
  formatFirstSeen,
  PATCHING_FILTER_KEYS,
  PATCHING_FILTERS,
  PATCHING_PRIMARY,
  SLA_STATUS_DOT,
  type PatchingColumnDef,
  type PatchingList,
  type PatchingRow,
  type PatchingSummary,
} from '@/lib/patching';
import type { FilterOptions } from '@/lib/types';
import { cn } from '@/lib/utils';

const isOverdue = (v: string | null) => !!v && v.trim().toLowerCase() === 'overdue';

function AppHeader({ label, hint }: { label: string; hint?: string }) {
  return (
    <span title={hint}>
      {label} <span className="font-normal text-muted-foreground/70">· app</span>
    </span>
  );
}

function Truncated({ value, width = 'max-w-[240px]', mono }: { value: string; width?: string; mono?: boolean }) {
  return (
    <div title={value} className={cn(width, 'truncate', mono && 'font-mono text-[13px] leading-5')}>
      {value}
    </div>
  );
}

function cellFor(c: PatchingColumnDef, r: PatchingRow) {
  if (c.type === 'sla') return <SlaDate date={r.slaDue} status={r.slaStatus} />;
  if (c.type === 'priority') return <span title={`Score ${r.priorityScore}`}><PriorityBadge priority={r.priority} /></span>;
  if (c.type === 'actionStatus') return <StatusBadge status={r.actionStatus} />;
  if (c.id === 'firstSeen') {
    if (r.firstSeen) return <span className="num whitespace-nowrap">{formatFirstSeen(r.firstSeen)}</span>;
    return r.firstSeenRaw ? <span className="italic text-muted-foreground" title="Not a valid date">{r.firstSeenRaw}</span> : null;
  }
  if (c.id === 'timeline') {
    if (r.timeline) return <span className="num whitespace-nowrap">{formatDateShort(r.timeline)}</span>;
    return r.timelineRaw ? <span className="italic text-muted-foreground" title="Not a valid date">{r.timelineRaw}</span> : null;
  }
  const v = r[c.id as keyof PatchingRow] as string | number | null;
  if (v === null || v === undefined || v === '') return null;
  if (c.type === 'int') return <span className="num">{formatNumber(v as number)}</span>;
  if (c.id === 'agingStatus') return <span className={cn('whitespace-nowrap', isOverdue(String(v)) && 'font-medium text-sev-critical')}>{String(v)}</span>;
  if (c.id === 'pluginName') return <Truncated value={String(v)} width="max-w-[340px]" />;
  if (c.type === 'longtext') return <Truncated value={String(v)} width="max-w-[300px]" />;
  return <Truncated value={String(v)} />;
}

function tableColumns(layout: PatchingColumnDef[], from: string): Column<PatchingRow>[] {
  return layout.map((c, i) => {
    const first = i === 0;
    const numeric = c.type === 'int';
    const edge = c.app && layout[i - 1] && !layout[i - 1].app;
    return {
      key: c.id,
      header: c.app ? <AppHeader label={c.header} hint={APP_COLUMN_HINT[c.id]} /> : c.header,
      sortKey: c.sortKey,
      sticky: first,
      headClassName: cn('align-bottom pb-2', numeric && 'text-right', edge && 'border-l'),
      className: cn(numeric && 'text-right', edge && 'border-l'),
      skeleton: c.type === 'longtext' || c.id === 'pluginName' ? 'w-40' : 'w-20',
      cell: (r) => {
        if (!first) return cellFor(c, r);
        const text = r.ipAddress ?? `Finding #${r.id}`;
        return (
          <Link
            to={`/monitoring/patching/${r.id}`}
            state={{ from }}
            onClick={(e) => e.stopPropagation()}
            title={text}
            className={cn('block max-w-[160px] truncate rounded-sm font-medium text-foreground underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50', r.ipAddress && 'font-mono text-[13px] leading-5')}
          >
            {text}
          </Link>
        );
      },
    };
  });
}

const PLACEHOLDER: Column<PatchingRow>[] = Array.from({ length: 8 }, (_, i) => ({ key: `ph${i}`, header: '', cell: () => null, skeleton: 'w-24' }));

interface Tile {
  key: string;
  label: string;
  count: number | undefined;
  dot?: string;
  /** Filter the tile toggles; omitted for plain counts. */
  filter?: { key: string; value: string };
}

/** Counts of the filtered findings; a tile with a filter narrows the table to it. */
function Summary({ summary, multi, onToggle }: { summary: PatchingSummary | undefined; multi: Record<string, string[]>; onToggle: (key: string, value: string) => void }) {
  const open = countOf(summary?.vulnStatus, 'OPEN');
  const overdue = countOf(summary?.agingStatus, 'Overdue');
  const onTrack = countOf(summary?.agingStatus, 'On Track');
  const tiles: Tile[] = [
    { key: 'total', label: 'Findings', count: summary?.total },
    { key: 'hosts', label: 'Hosts (ip)', count: summary?.hosts },
    { key: 'open', label: 'vuln_status OPEN', count: summary && open.count, filter: { key: 'vulnStatus', value: open.value } },
    { key: 'overdue', label: 'Overdue', count: summary && overdue.count, dot: 'bg-sev-critical', filter: { key: 'agingStatus', value: overdue.value } },
    { key: 'ontrack', label: 'On Track', count: summary && onTrack.count, dot: 'bg-sev-low', filter: { key: 'agingStatus', value: onTrack.value } },
    { key: 'sla', label: 'SLA passed · app', count: summary?.slaStatus.PASSED, dot: SLA_STATUS_DOT.PASSED, filter: { key: 'slaStatus', value: 'PASSED' } },
  ];
  return (
    <section aria-label="Summary" className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {tiles.map((t) => {
        const active = !!t.filter && (multi[t.filter.key] ?? []).some((v) => v.toLowerCase() === t.filter!.value.toLowerCase());
        const body = (
          <>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {t.dot && <span aria-hidden className={cn('size-2 rounded-full', t.dot)} />}
              {t.label}
            </div>
            <div className="num mt-1 text-xl font-semibold leading-none text-foreground">{t.count === undefined ? '–' : t.count.toLocaleString('en-US')}</div>
          </>
        );
        if (!t.filter) return <div key={t.key} className="rounded-lg border bg-card px-3 py-2.5">{body}</div>;
        return (
          <button
            key={t.key}
            type="button"
            aria-pressed={active}
            onClick={() => onToggle(t.filter!.key, t.filter!.value)}
            className={cn(
              'rounded-lg border bg-card px-3 py-2.5 text-left outline-none transition-colors hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring/50',
              active && 'border-primary ring-1 ring-primary',
            )}
          >
            {body}
          </button>
        );
      })}
    </section>
  );
}

function MobileCard({ row }: { row: PatchingRow }) {
  return (
    <div className="space-y-1">
      <div className="line-clamp-2 font-medium">{findingLabel(row)}</div>
      <div className="truncate text-xs text-muted-foreground">{[row.ipAddress, row.appName, row.tindakLanjut].filter(Boolean).join(' · ') || '—'}</div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <PriorityBadge priority={row.priority} />
        <StatusBadge status={row.actionStatus} />
        {row.agingStatus && <span className={cn(isOverdue(row.agingStatus) && 'font-medium text-sev-critical')}>{row.agingStatus}</span>}
        <span>
          SLA due <SlaDate date={row.slaDue} status={row.slaStatus} />
        </span>
      </div>
    </div>
  );
}

export function PatchingPage() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = `${location.pathname}${location.search}`;
  const filters = useUrlFilters('patching', { sort: DEFAULT_SORT }, PATCHING_FILTER_KEYS);
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);

  const params = { ...filters.apiParams, page: filters.page, pageSize: filters.pageSize, sort: filters.sort ?? undefined, dir: filters.dir ?? undefined };
  const list = useQuery({ queryKey: ['patching', params], queryFn: () => api.get<PatchingList>(`/patching${toQuery(params)}`), placeholderData: keepPreviousData });
  const layout = useQuery({ queryKey: ['patching-layout'], queryFn: () => api.get<{ columns: PatchingColumnDef[] }>('/patching/layout'), staleTime: 5 * 60_000 });
  const options = useQuery({ queryKey: ['patching-filter-options'], queryFn: () => api.get<FilterOptions>('/patching/filter-options'), staleTime: 60_000 });
  const columns = useMemo(() => (layout.data ? tableColumns(layout.data.columns, from) : PLACEHOLDER), [layout.data, from]);

  const toggle = (key: string, value: string) => {
    const current = filters.multi[key] ?? [];
    const has = current.some((v) => v.toLowerCase() === value.toLowerCase());
    filters.setMulti(key, has ? current.filter((v) => v.toLowerCase() !== value.toLowerCase()) : [...current, value]);
  };

  const empty =
    filters.activeCount === 0 ? (
      <EmptyState
        icon={ShieldCheck}
        title="No patching findings yet"
        description={can('import.run') ? 'Import the patching sheet (ip … Note). Every row is checked before anything is saved.' : 'The Capacity Management team has not imported the patching sheet yet.'}
        action={
          can('import.run') ? (
            <Button onClick={() => setImporting(true)}>
              <FileUp />
              Import patching
            </Button>
          ) : undefined
        }
      />
    ) : undefined;

  return (
    <>
      <PageHeader
        eyebrow="Monitoring · Vulnerability assessment"
        title="Patching"
        description="Vulnerability findings per host from the patching sheet (columns A–R) and their follow-up. The app adds SLA due (First Seen + sla_cisa days), Priority and Action status."
        actions={
          <>
            {can('import.run') && (
              <Button size="sm" variant="outline" onClick={() => setImporting(true)}>
                <FileUp />
                Import
              </Button>
            )}
            {can('records.edit') && (
              <Button size="sm" onClick={() => setCreating(true)}>
                <Plus />
                Add finding
              </Button>
            )}
          </>
        }
      />
      <Summary summary={list.data?.summary} multi={filters.multi} onToggle={toggle} />
      <div className="rounded-lg border bg-card">
        <div className="border-b p-3">
          <FilterBar
            category={null}
            defs={PATCHING_FILTERS}
            primaryKeys={PATCHING_PRIMARY}
            dateRange={false}
            noun={{ one: 'finding', many: 'findings' }}
            filters={filters}
            options={options.data}
            optionsLoading={options.isLoading}
            searchPlaceholder="Search ip, appname, pluginName, pic, remark…"
            total={list.data?.total}
            actions={can('reports.export') && <ExportButton path="/patching/export" params={{ ...filters.apiParams, ...(filters.sort ? { sort: filters.sort } : {}), ...(filters.dir ? { dir: filters.dir } : {}) }} label="Patching" />}
          />
        </div>
        <DataTable
          columns={columns}
          rows={list.data?.items}
          rowKey={(r) => r.id}
          loading={list.isLoading || layout.isLoading}
          fetching={list.isFetching}
          error={list.error ?? layout.error}
          onRetry={() => {
            void list.refetch();
            void layout.refetch();
          }}
          sort={filters.sort ?? DEFAULT_SORT}
          dir={filters.dir ?? defaultDir(filters.sort)}
          onSort={filters.toggleSort}
          onRowClick={(r) => navigate(`/monitoring/patching/${r.id}`, { state: { from } })}
          mobileCard={(r) => <MobileCard row={r} />}
          empty={empty}
          minWidth={Math.max(1040, columns.length * 130)}
        />
        {list.data && list.data.total > 0 && (
          <Pagination page={filters.page} pageSize={filters.pageSize} total={list.data.total} onPage={filters.setPage} onPageSize={filters.setPageSize} noun="findings" />
        )}
      </div>
      {creating && <PatchingFormDialog open onOpenChange={setCreating} onSaved={(id) => navigate(`/monitoring/patching/${id}`, { state: { from } })} />}
      {importing && <PatchingImportDialog open onOpenChange={setImporting} />}
    </>
  );
}
