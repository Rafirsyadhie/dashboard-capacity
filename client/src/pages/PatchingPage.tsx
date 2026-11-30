import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ClipboardCheck, FileBarChart, FileUp, Pencil, Plus, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { DataTable, Pagination, type Column } from '@/components/common/DataTable';
import { ExportButton } from '@/components/common/ExportButton';
import { PriorityBadge, StatusBadge } from '@/components/common/badges';
import { FilterBar } from '@/components/common/FilterBar';
import { EmptyState, PageHeader } from '@/components/common/states';
import { TableLayoutToggle, useTableLayout } from '@/components/common/TableLayoutToggle';
import { useUrlTab, ViewTabs } from '@/components/common/ViewTabs';
import { PatchingFollowUpDialog } from '@/components/patching/PatchingFollowUpDialog';
import { PatchingSummaryCharts } from '@/components/patching/PatchingSummaryCharts';
import { PatchingFormDialog } from '@/components/patching/PatchingFormDialog';
import { PatchingImportDialog } from '@/components/patching/PatchingImportDialog';
import { ReportDialog } from '@/components/reports/ReportDialog';
import { SlaDate } from '@/components/patching/SlaDate';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { api, toQuery } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useUrlFilters } from '@/lib/filters';
import { formatDateShort, formatNumber, formatRelativeDays, todayIso } from '@/lib/format';
import { daysUntil } from '@/lib/inventory';
import {
  APP_COLUMN_HINT,
  DEFAULT_SORT,
  defaultDir,
  findingLabel,
  formatFirstSeen,
  PATCHING_FILTER_KEYS,
  PATCHING_FILTERS,
  PATCHING_PRIMARY,
  type PatchingColumnDef,
  type PatchingList,
  type PatchingRow,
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

/** The progress bar of the EOS pages. */
function ProgressBar({ value }: { value: number }) {
  return (
    <div className="flex w-[72px] items-center gap-1.5">
      <Progress value={value} className="h-1.5" aria-label="Progress" />
      <span className="num w-8 text-right text-xs text-muted-foreground">{value}%</span>
    </div>
  );
}

function cellFor(c: PatchingColumnDef, r: PatchingRow) {
  if (c.type === 'sla') return <SlaDate date={r.slaDue} status={r.slaStatus} />;
  if (c.type === 'priority') return <span title={`Score ${r.priorityScore}`}><PriorityBadge priority={r.priority} /></span>;
  if (c.type === 'actionStatus') return <StatusBadge status={r.actionStatus} patching />;
  if (c.type === 'progress') return <ProgressBar value={r.progressPercent} />;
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

/** Tabs of the Patching page (they replace the summary tiles). */
const TAB_KEYS = ['all', 'slaPassed', 'overdue', 'dueSoon', 'notStarted', 'completed'] as const;
const TABS = [
  { key: 'all', label: 'All findings' },
  { key: 'slaPassed', label: 'SLA overdue', alert: true },
  { key: 'overdue', label: 'Timeline missed', alert: true },
  { key: 'dueSoon', label: 'Due in 30 days' },
  { key: 'notStarted', label: 'Not started' },
  { key: 'completed', label: 'Completed' },
];
const TAB_HELP: Record<(typeof TAB_KEYS)[number], string> = {
  all: 'Every finding of the patching sheet.',
  overdue: 'Timeline passed and Status is not Done, whatever the SLA. Derived from the date — Status is never changed automatically.',
  slaPassed: 'SLA due (First Seen + sla_ciso days) has passed and Status is not Done.',
  dueSoon: 'SLA due falls in the next 30 days and Status is not Done.',
  notStarted: 'Status is blank and the Timeline has not passed.',
  completed: 'Status is Done.',
};

const dash = <span className="text-muted-foreground">—</span>;

/** The Compact table: summary columns like the EOS pages, Priority first. */
function compactColumns(from: string, canUpdate: boolean, onUpdate: (r: PatchingRow) => void): Column<PatchingRow>[] {
  const head = 'align-bottom pb-2';
  return [
    {
      key: 'priority',
      header: 'Priority',
      sortKey: 'priority',
      headClassName: head,
      skeleton: 'w-16',
      cell: (r) => (
        <span title={`Score ${r.priorityScore}`}>
          <PriorityBadge priority={r.priority} />
        </span>
      ),
    },
    {
      key: 'finding',
      header: 'Finding',
      sortKey: 'pluginName',
      headClassName: head,
      skeleton: 'w-48',
      cell: (r) => {
        const text = findingLabel(r);
        return (
          <div className="min-w-0 max-w-[195px]">
            <Link
              to={`/monitoring/patching/${r.id}`}
              state={{ from }}
              onClick={(e) => e.stopPropagation()}
              title={text}
              className="block truncate rounded-sm font-medium text-foreground underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              {text}
            </Link>
            {r.appName && (
              <div className="truncate text-xs text-muted-foreground" title={r.appName}>
                {r.appName}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'ip',
      header: 'IP address',
      sortKey: 'ipAddress',
      headClassName: head,
      skeleton: 'w-24',
      cell: (r) => (r.ipAddress ? <span className="whitespace-nowrap font-mono text-[13px] leading-5">{r.ipAddress}</span> : dash),
    },
    {
      key: 'sla',
      header: <AppHeader label="SLA due" hint={APP_COLUMN_HINT.slaDue} />,
      sortKey: 'slaDue',
      headClassName: head,
      skeleton: 'w-20',
      cell: (r) =>
        r.slaDue ? (
          <div className="whitespace-nowrap">
            <SlaDate date={r.slaDue} status={r.slaStatus} />
            <div className={cn('num text-xs', r.slaStatus === 'PASSED' ? 'text-sev-critical' : 'text-muted-foreground')}>{r.slaStatus === 'RESOLVED' ? 'Completed' : formatRelativeDays(daysUntil(r.slaDue))}</div>
          </div>
        ) : (
          dash
        ),
    },
    {
      key: 'tindakLanjut',
      header: 'Tindak Lanjut',
      sortKey: 'tindakLanjut',
      headClassName: head,
      skeleton: 'w-24',
      cell: (r) => (
        <div className="max-w-[130px]">
          <div className="truncate">{r.tindakLanjut ?? <span className="text-muted-foreground">Not decided</span>}</div>
          <div className={cn('num whitespace-nowrap text-xs', r.timeline && r.timeline < todayIso() && r.actionStatus !== 'COMPLETED' ? 'text-st-overdue' : 'text-muted-foreground')}>
            {r.timeline ? `Timeline ${formatDateShort(r.timeline)}` : r.timelineRaw ? `Timeline ${r.timelineRaw}` : 'No Timeline'}
          </div>
        </div>
      ),
    },
    {
      key: 'actionStatus',
      header: <AppHeader label="Action status" hint={APP_COLUMN_HINT.actionStatus} />,
      sortKey: 'actionStatus',
      headClassName: head,
      skeleton: 'w-20',
      cell: (r) => (
        <div>
          <StatusBadge status={r.actionStatus} patching />
          <div className="mt-0.5 max-w-[130px] truncate text-[11px] text-muted-foreground">
            Status {r.status || '—'} · DAC {r.dac || '—'}
          </div>
        </div>
      ),
    },
    {
      key: 'progress',
      header: 'Progress',
      sortKey: 'progressPercent',
      headClassName: head,
      skeleton: 'w-20',
      cell: (r) => <ProgressBar value={r.progressPercent} />,
    },
    {
      key: 'pic',
      header: 'PIC',
      sortKey: 'pic',
      headClassName: head,
      skeleton: 'w-24',
      cell: (r) =>
        r.pic || r.department ? (
          <div className="min-w-0 max-w-[130px]">
            <div className="truncate" title={r.pic ?? undefined}>
              {r.pic ?? '—'}
            </div>
            {r.department && <div className="truncate text-xs text-muted-foreground">{r.department}</div>}
          </div>
        ) : (
          dash
        ),
    },
    {
      key: 'update',
      header: <span className="sr-only">Update</span>,
      headClassName: head,
      cell: (r) =>
        canUpdate ? (
          <Button
            variant="outline"
            size="xs"
            onClick={(e) => {
              e.stopPropagation();
              onUpdate(r);
            }}
          >
            <Pencil />
            Update
          </Button>
        ) : null,
    },
  ];
}

function MobileCard({ row }: { row: PatchingRow }) {
  return (
    <div className="space-y-1">
      <div className="line-clamp-2 font-medium">{findingLabel(row)}</div>
      <div className="truncate text-xs text-muted-foreground">{[row.ipAddress, row.appName, row.tindakLanjut].filter(Boolean).join(' · ') || '—'}</div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <PriorityBadge priority={row.priority} />
        <StatusBadge status={row.actionStatus} patching />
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
  const [reporting, setReporting] = useState(false);
  const [updating, setUpdating] = useState<PatchingRow | null>(null);
  const [tableLayout, setTableLayout] = useTableLayout();
  const [tab, setTab] = useUrlTab(TAB_KEYS, 'tab');
  const tabParam: Record<string, string> = tab === 'all' ? {} : { tab };
  const canUpdate = can('actions.edit');

  const params = { ...filters.apiParams, ...tabParam, page: filters.page, pageSize: filters.pageSize, sort: filters.sort ?? undefined, dir: filters.dir ?? undefined };
  const list = useQuery({ queryKey: ['patching', params], queryFn: () => api.get<PatchingList>(`/patching${toQuery(params)}`), placeholderData: keepPreviousData });
  const layout = useQuery({ queryKey: ['patching-layout'], queryFn: () => api.get<{ columns: PatchingColumnDef[] }>('/patching/layout'), staleTime: 5 * 60_000 });
  const options = useQuery({ queryKey: ['patching-filter-options'], queryFn: () => api.get<FilterOptions>('/patching/filter-options'), staleTime: 60_000 });
  const columns = useMemo(() => {
    if (tableLayout === 'compact') return compactColumns(from, canUpdate, setUpdating);
    return layout.data ? tableColumns(layout.data.columns, from) : PLACEHOLDER;
  }, [tableLayout, layout.data, from, canUpdate]);
  const tabCounts = list.data?.summary.tabs;
  const toggleFilter = (key: string, value: string) => {
    const current = filters.multi[key] ?? [];
    filters.setMulti(key, current.includes(value) ? current.filter((v) => v !== value) : [...current, value]);
  };

  const empty =
    filters.activeCount === 0 && (tabCounts?.all ?? 0) === 0 ? (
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
    ) : tab !== 'all' ? (
      <EmptyState icon={ClipboardCheck} title="No findings in this view" description="Nothing matches this view and the current filters." />
    ) : undefined;

  return (
    <>
      <PageHeader
        eyebrow="Monitoring · Vulnerability assessment"
        title="Patching"
        description="Vulnerability findings per host. The app adds SLA due (First Seen + sla_ciso days), Priority and Action status."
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
      <PatchingSummaryCharts summary={list.data?.summary} active={filters.multi} onToggle={toggleFilter} activeTab={tab} onTab={setTab} />
      <ViewTabs tabs={TABS} active={tab} counts={tabCounts} onChange={setTab} label="Patching views" />
      <p className="mb-4 text-sm text-muted-foreground">{TAB_HELP[tab]}</p>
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
            actions={
              <>
                <TableLayoutToggle value={tableLayout} onChange={setTableLayout} />
                {can('reports.export') && (
                  <>
                    {/* Report as on the EOS pages (2026-11-27): summary + every finding, with the filters and tab. */}
                    <Button variant="outline" size="sm" onClick={() => setReporting(true)}>
                      <FileBarChart />
                      Report
                    </Button>
                    <ExportButton path="/patching/export" params={{ ...filters.apiParams, ...tabParam, ...(filters.sort ? { sort: filters.sort } : {}), ...(filters.dir ? { dir: filters.dir } : {}) }} label="Patching" />
                  </>
                )}
              </>
            }
          />
        </div>
        <DataTable
          columns={columns}
          rows={list.data?.items}
          rowKey={(r) => r.id}
          loading={list.isLoading || (tableLayout === 'sheet' && layout.isLoading)}
          fetching={list.isFetching}
          error={list.error ?? (tableLayout === 'sheet' ? layout.error : null)}
          onRetry={() => {
            void list.refetch();
            void layout.refetch();
          }}
          sort={filters.sort ?? DEFAULT_SORT}
          dir={filters.dir ?? defaultDir(filters.sort ?? DEFAULT_SORT)}
          onSort={filters.toggleSort}
          onRowClick={(r) => navigate(`/monitoring/patching/${r.id}`, { state: { from } })}
          mobileCard={(r) => <MobileCard row={r} />}
          empty={empty}
          minWidth={tableLayout === 'compact' ? 1100 : Math.max(1040, columns.length * 130)}
        />
        {list.data && list.data.total > 0 && (
          <Pagination page={filters.page} pageSize={filters.pageSize} total={list.data.total} onPage={filters.setPage} onPageSize={filters.setPageSize} noun="findings" />
        )}
      </div>
      {creating && <PatchingFormDialog open onOpenChange={setCreating} onSaved={(id) => navigate(`/monitoring/patching/${id}`, { state: { from } })} />}
      {reporting && <ReportDialog title="Patching Report" path="/reports/patching" historyQuery={{ type: 'patching' }} noun="finding" params={{ ...filters.apiParams, ...tabParam }} activeFilters={filters.activeCount + (tab === 'all' ? 0 : 1)} open onOpenChange={setReporting} />}
      {importing && <PatchingImportDialog open onOpenChange={setImporting} />}
      {updating && <PatchingFollowUpDialog row={updating} open onOpenChange={(o) => !o && setUpdating(null)} />}
    </>
  );
}
