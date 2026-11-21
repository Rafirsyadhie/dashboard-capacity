import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { CategoryTag, MitigationLabel, PriorityBadge, StatusBadge } from '@/components/common/badges';
import { DataTable, Pagination, type Column } from '@/components/common/DataTable';
import { ExportButton } from '@/components/common/ExportButton';
import { FilterBar } from '@/components/common/FilterBar';
import { NoDataYet, PageHeader } from '@/components/common/states';
import { RecordFormDialog } from '@/components/records/RecordFormDialog';
import { Button } from '@/components/ui/button';
import { api, toQuery } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useUrlFilters } from '@/lib/filters';
import { CATEGORY_PAGE, formatDate, formatRelativeDays, type Category } from '@/lib/format';
import type { FilterOptions, Paged, RecordRow } from '@/lib/types';
import { cn } from '@/lib/utils';

const DESCRIPTIONS: Record<Category, string> = {
  OS: 'Operating systems approaching or past End of Support, with their mitigation status.',
  DB: 'Database versions approaching or past End of Support, with their mitigation status.',
  HW: 'Hardware approaching or past End of Support, with their mitigation status.',
};

const SEARCH_PLACEHOLDER: Record<Category, string> = {
  OS: 'Search server name or IP address',
  DB: 'Search database name or IP address',
  HW: 'Search name, IP or serial number',
};

function AssetCell({ row, from }: { row: RecordRow; from: string }) {
  const primary = row.assetName ?? row.ipAddressNormalized ?? row.ipAddress ?? row.serialNumber ?? `Record #${row.id}`;
  const ip = row.ipAddressNormalized ?? row.ipAddress;
  return (
    <div className="min-w-0 max-w-[200px]">
      <Link
        to={`/records/${row.id}`}
        state={{ from }}
        onClick={(e) => e.stopPropagation()}
        className="block truncate font-medium text-foreground hover:underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded-sm"
        title={primary}
      >
        {primary}
      </Link>
      {row.assetName && ip && <div className="truncate font-mono text-xs text-muted-foreground">{ip}</div>}
    </div>
  );
}

function EosCell({ row }: { row: RecordRow }) {
  const past = row.daysToEos !== null && row.daysToEos < 0;
  return (
    <div className="whitespace-nowrap">
      <div className="num">{formatDate(row.eosDate)}</div>
      <div className={cn('num text-xs', past ? 'text-sev-critical' : 'text-muted-foreground')}>{row.eosDate ? formatRelativeDays(row.daysToEos) : 'No date recorded'}</div>
    </div>
  );
}

function MitigationCell({ row }: { row: RecordRow }) {
  return (
    <div className="whitespace-nowrap">
      <MitigationLabel type={row.mitigationType} raw={row.tindakLanjutRaw} />
      <div className="num text-xs text-muted-foreground">{row.targetDate ? `Target ${formatDate(row.targetDate)}` : 'No target date'}</div>
    </div>
  );
}

function columnsFor(category: Category, from: string): Column<RecordRow>[] {
  const asset: Column<RecordRow> = { key: 'asset', header: 'Asset', sortKey: 'assetName', cell: (r) => <AssetCell row={r} from={from} />, skeleton: 'w-40' };
  const app: Column<RecordRow> = {
    key: 'application',
    header: 'Application',
    sortKey: 'application',
    cell: (r) => (
      <div className="max-w-[190px]">
        <div className="truncate" title={r.application ?? ''}>{r.application ?? <span className="text-muted-foreground">—</span>}</div>
        <div className={cn('truncate text-xs', r.criticality === 'Critical' ? 'font-medium text-foreground/80' : 'text-muted-foreground')}>{r.criticality ?? 'Criticality not recorded'}</div>
      </div>
    ),
    skeleton: 'w-32',
  };
  const eos: Column<RecordRow> = { key: 'eos', header: 'EOS date', sortKey: 'eosDate', cell: (r) => <EosCell row={r} />, skeleton: 'w-20' };
  const priority: Column<RecordRow> = { key: 'priority', header: 'Priority', sortKey: 'priority', cell: (r) => <PriorityBadge priority={r.priority} />, skeleton: 'w-16' };
  const mitigation: Column<RecordRow> = { key: 'mitigation', header: 'Mitigation', sortKey: 'mitigationType', cell: (r) => <MitigationCell row={r} />, skeleton: 'w-24' };
  const status: Column<RecordRow> = { key: 'status', header: 'Action status', sortKey: 'actionStatus', cell: (r) => <StatusBadge status={r.displayStatus} />, skeleton: 'w-20' };
  const pic: Column<RecordRow> = {
    key: 'pic',
    header: 'PIC',
    sortKey: 'pic',
    cell: (r) => (
      <div className="max-w-[130px]">
        <div className="truncate">{r.pic ?? <span className="text-muted-foreground">—</span>}</div>
        {r.supportGroup && <div className="truncate text-xs text-muted-foreground">{r.supportGroup}</div>}
      </div>
    ),
    skeleton: 'w-24',
  };

  if (category === 'OS') {
    const os: Column<RecordRow> = {
      key: 'os',
      header: 'Operating system',
      sortKey: 'osNormalized',
      cell: (r) => (
        <div className="max-w-[165px]">
          <div className="truncate" title={r.osNormalized ?? ''}>{r.osNormalized ?? '—'}</div>
          {r.systemEnvironment && <div className="truncate text-xs text-muted-foreground">{r.systemEnvironment}{r.environment ? ` · ${r.environment}` : ''}</div>}
        </div>
      ),
      skeleton: 'w-36',
    };
    return [asset, os, app, eos, priority, mitigation, status, pic];
  }
  if (category === 'DB') {
    const db: Column<RecordRow> = {
      key: 'db',
      header: 'Database',
      sortKey: 'dbName',
      cell: (r) => (
        <div className="max-w-[200px]">
          <div className="truncate" title={r.dbName ?? ''}>{r.dbName ?? '—'}</div>
          {r.dbTechnology && <div className="truncate text-xs text-muted-foreground">{r.dbTechnology}</div>}
        </div>
      ),
      skeleton: 'w-32',
    };
    return [db, asset, app, eos, priority, mitigation, status, pic];
  }
  const hw: Column<RecordRow> = {
    key: 'hw',
    header: 'Vendor / model',
    sortKey: 'hardwareModel',
    cell: (r) => (
      <div className="max-w-[200px]">
        <div className="truncate">{r.hardwareModel ?? '—'}</div>
        <div className="truncate text-xs text-muted-foreground">{r.hardwareVendor ?? ''}</div>
      </div>
    ),
    skeleton: 'w-32',
  };
  const serial: Column<RecordRow> = {
    key: 'serial',
    header: 'Serial number',
    sortKey: 'serialNumber',
    cell: (r) => <span className="font-mono text-xs whitespace-nowrap">{r.serialNumber ?? <span className="font-sans text-muted-foreground">—</span>}</span>,
    skeleton: 'w-20',
  };
  return [asset, hw, serial, app, eos, priority, mitigation, status];
}

function subjectOf(r: RecordRow): string | null {
  return r.category === 'OS' ? r.osNormalized : r.category === 'DB' ? r.dbName : [r.hardwareVendor, r.hardwareModel].filter(Boolean).join(' ') || null;
}

function MobileCard({ row }: { row: RecordRow }) {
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

export function MonitoringPage({ category }: { category: Category }) {
  const { can } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const filters = useUrlFilters(`monitoring:${category}`, { sort: 'priority' });
  const [creating, setCreating] = useState(false);
  const from = `${location.pathname}${location.search}`;

  const params = { ...filters.apiParams, category, page: filters.page, pageSize: filters.pageSize, sort: filters.sort ?? undefined, dir: filters.dir ?? undefined };
  const list = useQuery({
    queryKey: ['records', params],
    queryFn: () => api.get<Paged<RecordRow>>(`/records${toQuery(params)}`),
    placeholderData: keepPreviousData,
  });
  const options = useQuery({
    queryKey: ['filter-options', category],
    queryFn: () => api.get<FilterOptions>(`/records/filter-options${toQuery({ category })}`),
    staleTime: 60_000,
  });

  return (
    <>
      <PageHeader
        eyebrow={<span className="inline-flex items-center gap-2">EOS Monitoring <CategoryTag category={category} long /></span>}
        title={CATEGORY_PAGE[category]}
        description={DESCRIPTIONS[category]}
        actions={
          can('records.edit') && (
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus />
              New record
            </Button>
          )
        }
      />
      <div className="rounded-lg border bg-card">
        <div className="border-b p-3">
          <FilterBar
            category={category}
            filters={filters}
            options={options.data}
            optionsLoading={options.isLoading}
            searchPlaceholder={SEARCH_PLACEHOLDER[category]}
            total={list.data?.total}
            actions={can('reports.export') && <ExportButton path="/exports/records" params={{ ...filters.apiParams, category }} label={CATEGORY_PAGE[category]} />}
          />
        </div>
        <DataTable
          columns={columnsFor(category, from)}
          rows={list.data?.items}
          rowKey={(r) => r.id}
          loading={list.isLoading}
          fetching={list.isFetching}
          error={list.error}
          onRetry={() => list.refetch()}
          sort={filters.sort ?? 'priority'}
          dir={filters.dir ?? (filters.sort === null || filters.sort === 'priority' ? 'desc' : 'asc')}
          onSort={filters.toggleSort}
          onRowClick={(r) => navigate(`/records/${r.id}`, { state: { from } })}
          mobileCard={(r) => <MobileCard row={r} />}
          empty={filters.activeCount === 0 ? <NoDataYet what={`${CATEGORY_PAGE[category]} records`} /> : undefined}
          minWidth={1040}
        />
        {list.data && list.data.total > 0 && (
          <Pagination page={filters.page} pageSize={filters.pageSize} total={list.data.total} onPage={filters.setPage} onPageSize={filters.setPageSize} />
        )}
      </div>
      {creating && <RecordFormDialog category={category} open onOpenChange={setCreating} onSaved={(id) => navigate(`/records/${id}`, { state: { from } })} />}
    </>
  );
}
