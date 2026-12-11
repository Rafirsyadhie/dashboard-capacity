import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ClipboardCheck, FileBarChart, FileUp, History, Library, Plus } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { CategoryTag, PriorityBadge, StatusBadge } from '@/components/common/badges';
import { NotInListMark } from '@/components/common/ChoiceSelect';
import { BulkDeleteBar, BulkDeleteButton, useRowSelection } from '@/components/common/BulkDelete';
import { DataTable, Pagination } from '@/components/common/DataTable';
import { ExportButton } from '@/components/common/ExportButton';
import { FilterBar } from '@/components/common/FilterBar';
import { EmptyState, NoDataYet, PageHeader } from '@/components/common/states';
import { TableLayoutToggle, useTableLayout } from '@/components/common/TableLayoutToggle';
import { useUrlTab, ViewTabs } from '@/components/common/ViewTabs';
import { ImportDialog } from '@/components/import/ImportDialog';
import { compactRecordColumns } from '@/components/records/compactColumns';
import { EosSummaryCharts } from '@/components/records/EosSummaryCharts';
import { RecordFollowUpDialog } from '@/components/records/RecordFollowUpDialog';
import { RecordFormDialog } from '@/components/records/RecordFormDialog';
import { EosReportDialog } from '@/components/reports/EosReportDialog';
import { Button } from '@/components/ui/button';
import { api, toQuery } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useUrlFilters } from '@/lib/filters';
import { CATEGORY_PAGE, formatDate, formatDateShort, formatRelativeDays } from '@/lib/format';
import { cn } from '@/lib/utils';

const DESCRIPTIONS = {
  OS: 'Operating systems nearing or overdue for End of Support.',
  DB: 'Database versions nearing or overdue for End of Support.',
  HW: 'Hardware nearing or overdue for End of Support.',
};

const SEARCH_PLACEHOLDER = {
  OS: 'Search fullname, hostname or IP address',
  DB: 'Search database name or IP address',
  HW: 'Search name, IP, serial number or model',
};

/** Tabs on each record's follow-up (no Escalated tab, decided 2026-11-25). */
const TAB_KEYS = ['all', 'eosOverdue', 'overdue', 'attention', 'onTrack', 'dueSoon', 'completed'];
const TABS = [
  { key: 'all', label: 'All records' },
  { key: 'eosOverdue', label: 'EOS overdue', alert: true },
  { key: 'overdue', label: 'Target date missed', alert: true },
  { key: 'attention', label: 'Requires attention' },
  { key: 'onTrack', label: 'On track' },
  { key: 'dueSoon', label: 'Due in 30 days' },
  { key: 'completed', label: 'Completed' },
];
const TAB_HELP = {
  all: 'Every record of this sheet.',
  eosOverdue: 'EOS date overdue and the follow-up is not completed. Derived from the date — statuses are never changed automatically.',
  overdue: 'Target completion date overdue and the follow-up is not completed, whatever the EOS date. Derived from the date — statuses are never changed automatically.',
  attention: 'Open follow-ups without a clear action plan: no decision, no target completion date, or an unmapped status.',
  onTrack: 'In progress, pending, on hold or not started, and the target completion date is not overdue yet. The same records as "On track" on the dashboard.',
  dueSoon: 'Open follow-ups whose target completion date falls in the next 30 days (a reminder; they are also counted in On track).',
  completed: 'Follow-ups recorded as completed.',
};

const MONO_FIELDS = new Set(['ipAddress', 'ipAddressNormalized', 'ipDisplay', 'serialNumber']);

function sheetValue(row, c) {
  const v = row.sheet[c.field];
  if (v === null || v === undefined || v === '') return '';
  if (c.format === 'date') return formatDate(v);
  if (c.format === 'date-short') return formatDateShort(v);
  return v;
}

/** Table columns in the workbook's order and with its headers; empty cells stay blank, as in Excel. */
function sheetColumns(layout, from) {
  return layout.map((c, i) => {
    const first = i === 0;
    const longHeader = c.header.length > 22;
    return {
      key: `${i}:${c.id}`,
      header: c.header,
      sortKey: c.sortKey,
      sticky: first,
      // Bottom-aligned so short headers line up with wrapped long ones (as in the workbook).
      headClassName: cn('align-bottom pb-2', longHeader && 'min-w-[170px] max-w-[210px] whitespace-normal leading-snug pt-2'),
      skeleton: c.format === 'longtext' ? 'w-48' : 'w-20',
      cell: (r) => {
        const text = sheetValue(r, c);
        if (first) {
          return (
            <Link
              to={`/records/${r.id}`}
              state={{ from }}
              onClick={(e) => e.stopPropagation()}
              title={text}
              className={cn(
                'block max-w-[230px] truncate font-medium text-foreground underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50 rounded-sm',
                MONO_FIELDS.has(c.field) && 'font-mono text-[13px] leading-5',
              )}
            >
              {text || `Record #${r.id}`}
            </Link>
          );
        }
        if (!text) return null;
        if (r.notInList?.includes(c.field)) {
          return (
            <div title={`${text} (not in the dropdown list)`} className="max-w-[240px]">
              <div className="truncate">{text}</div>
              <NotInListMark />
            </div>
          );
        }
        return (
          <div
            title={text}
            className={cn(
              'truncate',
              c.format === 'longtext' ? 'max-w-[340px]' : 'max-w-[240px]',
              (c.format === 'date' || c.format === 'date-short' || c.format === 'datetime') && 'num whitespace-nowrap',
              MONO_FIELDS.has(c.field) && 'font-mono text-[13px] leading-5',
            )}
          >
            {text}
          </div>
        );
      },
    };
  });
}

function AppHeader({ label }) {
  return (
    <span title="Computed by the application; not a workbook column">
      {label} <span className="font-normal text-muted-foreground/70">· app</span>
    </span>
  );
}

/** The two columns the app adds after the workbook columns. */
const APP_COLUMNS = [
  {
    key: 'app:priority',
    header: <AppHeader label="Priority" />,
    sortKey: 'priority',
    headClassName: 'border-l align-bottom pb-2',
    className: 'border-l',
    skeleton: 'w-16',
    cell: (r) => <PriorityBadge priority={r.priority} />,
  },
  { key: 'app:status', header: <AppHeader label="Action status" />, sortKey: 'actionStatus', headClassName: 'align-bottom pb-2', skeleton: 'w-20', cell: (r) => <StatusBadge status={r.displayStatus} /> },
];

const PLACEHOLDER_COLUMNS = Array.from({ length: 8 }, (_, i) => ({ key: `ph${i}`, header: '', cell: () => null, skeleton: 'w-24' }));

function subjectOf(r) {
  return r.category === 'OS' ? r.osNormalized : r.category === 'DB' ? r.dbName : [r.hardwareVendor, r.hardwareModel].filter(Boolean).join(' ') || null;
}

function MobileCard({ row }) {
  const primary = row.assetName ?? row.ipAddressNormalized ?? row.ipAddress ?? row.serialNumber ?? `Record #${row.id}`;
  return (
    <div className="space-y-1.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate font-medium">{primary}</div>
          <div className="truncate text-xs text-muted-foreground">{subjectOf(row) ?? '—'}{row.application ? ` · ${row.application}` : ''}</div>
        </div>
        <PriorityBadge priority={row.priority} />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className={cn('num', row.daysToEos !== null && row.daysToEos < 0 ? 'text-sev-critical' : 'text-muted-foreground')}>
          EOS {formatDate(row.eosDate)} · {formatRelativeDays(row.daysToEos)}
        </span>
        <StatusBadge status={row.displayStatus} />
      </div>
    </div>
  );
}

export function MonitoringPage({ category }) {
  const { can } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const filters = useUrlFilters(`monitoring:${category}`, { sort: 'priority' });
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [updating, setUpdating] = useState(null);
  const closeUpdate = useCallback(() => setUpdating(null), []);
  const [tableLayout, setTableLayout] = useTableLayout();
  const [tab, setTab] = useUrlTab(TAB_KEYS, 'tab');
  const from = `${location.pathname}${location.search}`;
  const tabParam = tab === 'all' ? {} : { tab };

  const params = { ...filters.apiParams, ...tabParam, category, page: filters.page, pageSize: filters.pageSize, sort: filters.sort ?? undefined, dir: filters.dir ?? undefined };
  // Bulk delete (2026-12-09): ticks are kept while paging and cleared when the filters or the tab change.
  const canDelete = can('records.edit');
  const selection = useRowSelection(JSON.stringify({ ...params, page: undefined, pageSize: undefined, sort: undefined, dir: undefined }), (r) => r.assetName ?? r.ipAddressNormalized ?? r.ipAddress ?? r.serialNumber ?? `Record #${r.id}`);
  const list = useQuery({
    queryKey: ['records', params],
    queryFn: () => api.get(`/records${toQuery(params)}`),
    placeholderData: keepPreviousData,
  });
  const layout = useQuery({
    queryKey: ['sheet-layout', category],
    queryFn: () => api.get(`/records/layout${toQuery({ category })}`),
    staleTime: 60_000,
  });
  const options = useQuery({
    // Options follow the other active filters (2026-12-09).
    queryKey: ['filter-options', category, filters.apiParams],
    queryFn: () => api.get(`/records/filter-options${toQuery({ ...filters.apiParams, category })}`),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
  const summary = useQuery({
    // With the tab: the Priority and EOS due cards follow it (cross-filter, 2026-12-11); the tab counts leave it out.
    queryKey: ['records-summary', category, filters.apiParams, tab],
    queryFn: () => api.get(`/records/summary${toQuery({ ...filters.apiParams, ...tabParam, category })}`),
    placeholderData: keepPreviousData,
  });
  const tabCounts = summary.data
    ? Object.fromEntries([...Object.entries(summary.data).filter(([, v]) => typeof v === 'number'), ['all', summary.data.total]])
    : undefined;
  const toggleFilter = (key, value) => {
    const current = filters.multi[key] ?? [];
    filters.setMulti(key, current.includes(value) ? current.filter((v) => v !== value) : [...current, value]);
  };
  const canUpdate = can('actions.edit');
  const columns = useMemo(() => {
    if (tableLayout === 'compact') return compactRecordColumns(category, { from, canUpdate, onUpdate: (r) => setUpdating(r.id) });
    return layout.data ? [...sheetColumns(layout.data.columns, from), ...APP_COLUMNS] : PLACEHOLDER_COLUMNS;
  }, [tableLayout, category, layout.data, from, canUpdate]);
  const sheetLoading = tableLayout === 'sheet' && layout.isLoading;

  return (
    <>
      <PageHeader
        eyebrow={<span className="inline-flex items-center gap-2">Monitoring <CategoryTag category={category} long /></span>}
        title={CATEGORY_PAGE[category]}
        description={DESCRIPTIONS[category]}
        actions={
          <>
            {category === 'HW' && (
              <Button size="sm" variant="outline" asChild>
                <Link to="/monitoring/hw/models">
                  <Library />
                  Model EOS reference
                </Link>
              </Button>
            )}
            {can('import.view') && (
              <Button size="sm" variant="outline" asChild>
                <Link to={`/import${toQuery({ category })}`}>
                  <History />
                  Import history
                </Link>
              </Button>
            )}
            {can('import.run') && (
              <Button size="sm" variant="outline" onClick={() => setImporting(true)}>
                <FileUp />
                Import
              </Button>
            )}
            {can('records.edit') && (
              <Button size="sm" onClick={() => setCreating(true)}>
                <Plus />
                New record
              </Button>
            )}
          </>
        }
      />
      <EosSummaryCharts
        summary={summary.data}
        activeTab={tab}
        tabLabel={tab === 'all' ? null : TABS.find((t) => t.key === tab)?.label}
        activePriority={filters.multi.priority ?? []}
        activeEosDue={filters.multi.eosDue ?? []}
        onTab={setTab}
        onPriority={(p) => toggleFilter('priority', p)}
        onEosDue={(d) => toggleFilter('eosDue', d)}
      />
      <ViewTabs tabs={TABS} active={tab} counts={tabCounts} onChange={setTab} label={`${CATEGORY_PAGE[category]} views`} />
      <p className="mb-4 text-sm text-muted-foreground">{TAB_HELP[tab]}</p>
      <div className="rounded-lg border bg-card">
        <div className="border-b p-3">
          <FilterBar
            category={category}
            filters={filters}
            options={options.data}
            optionsLoading={options.isLoading}
            searchPlaceholder={SEARCH_PLACEHOLDER[category]}
            total={list.data?.total}
            actions={
              <>
                {canDelete && <BulkDeleteButton selection={selection} />}
                <TableLayoutToggle value={tableLayout} onChange={setTableLayout} />
                {can('reports.export') && (
                  <>
                    <Button variant="outline" size="sm" onClick={() => setReporting(true)}>
                      <FileBarChart />
                      Report
                    </Button>
                    <ExportButton path="/exports/records" params={{ ...filters.apiParams, ...tabParam, category }} label={CATEGORY_PAGE[category]} />
                  </>
                )}
              </>
            }
          />
        </div>
        {canDelete && <BulkDeleteBar selection={selection} path="/records" noun={['record', 'records']} detail="Each record goes together with its follow-up, history, notes and original cells." />}
        <DataTable
          columns={columns}
          rows={list.data?.items}
          rowKey={(r) => r.id}
          loading={list.isLoading || sheetLoading}
          fetching={list.isFetching}
          error={list.error ?? (tableLayout === 'sheet' ? layout.error : null)}
          onRetry={() => {
            void list.refetch();
            void layout.refetch();
          }}
          sort={filters.sort ?? 'priority'}
          dir={filters.dir ?? (filters.sort === null || filters.sort === 'priority' ? 'desc' : 'asc')}
          onSort={filters.toggleSort}
          onRowClick={(r) => navigate(`/records/${r.id}`, { state: { from } })}
          selection={canDelete && selection.active ? selection : undefined}
          mobileCard={(r) => <MobileCard row={r} />}
          empty={
            summary.data?.total === 0 && filters.activeCount === 0 ? (
              <NoDataYet what={`${CATEGORY_PAGE[category]} records`} onImport={() => setImporting(true)} />
            ) : tab !== 'all' ? (
              <EmptyState icon={ClipboardCheck} title="No records in this view" description="Nothing matches this view and the current filters." />
            ) : undefined
          }
          minWidth={tableLayout === 'compact' ? 1100 : Math.max(1040, columns.length * 115)}
        />
        {list.data && list.data.total > 0 && (
          <Pagination page={filters.page} pageSize={filters.pageSize} total={list.data.total} onPage={filters.setPage} onPageSize={filters.setPageSize} />
        )}
      </div>
      {updating !== null && <RecordFollowUpDialog recordId={updating} onClose={closeUpdate} />}
      {reporting && <EosReportDialog category={category} params={{ ...filters.apiParams, ...tabParam }} activeFilters={filters.activeCount} open onOpenChange={setReporting} />}
      {importing && <ImportDialog kind={category} open onOpenChange={setImporting} />}
      {creating && <RecordFormDialog category={category} open onOpenChange={setCreating} onSaved={(id) => navigate(`/records/${id}`, { state: { from } })} />}
    </>
  );
}
