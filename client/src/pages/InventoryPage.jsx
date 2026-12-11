import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { FileUp, Library, Plus, Server } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { BulkDeleteBar, BulkDeleteButton, useRowSelection } from '@/components/common/BulkDelete';
import { DataTable, Pagination } from '@/components/common/DataTable';
import { ExportButton } from '@/components/common/ExportButton';
import { FilterBar } from '@/components/common/FilterBar';
import { EmptyState, PageHeader } from '@/components/common/states';
import { TypedTag } from '@/components/hardware-models/parts';
import { EosDate } from '@/components/inventory/EosDate';
import { InventoryFormDialog } from '@/components/inventory/InventoryFormDialog';
import { Button } from '@/components/ui/button';
import { api, toQuery } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useUrlFilters } from '@/lib/filters';
import { formatNumber } from '@/lib/format';
import {
  DEFAULT_SORT,
  EOS_STATUS_DOT,
  EOS_STATUS_LABEL,
  EOS_STATUS_ORDER,
  eosValue,
  INVENTORY_FILTER_KEYS,
  INVENTORY_FILTERS,
  INVENTORY_PRIMARY,
  rowLabel,
  VIEW_DESCRIPTION,
  VIEW_EOS,
  VIEW_NAV,
  VIEW_PATH,
  VIEW_TITLE,
} from '@/lib/inventory';
import { cn } from '@/lib/utils';

const VIEWS = ['server', 'db', 'hardware'];
/** "Add to inventory" pre-fills what puts the new server in the view it was added from (2026-11-26). */
const ADD_DEFAULTS = { server: {}, db: { serverFunction: 'Database' }, hardware: { isVirtual: 'Physic' } };

function AppHeader({ label }) {
  return (
    <span title="Looked up from the EOS records with the same IP address and Application; not an inventory sheet column">
      {label} <span className="font-normal text-muted-foreground/70">· app</span>
    </span>
  );
}

/** Where the EOS OS date comes from, for the cell tooltip. */
function eosOsSource(r) {
  if (!r.eosOs) return null;
  if (r.eosOs.source === 'inventory') return 'Not in the OS sheet: the inventory EOS OS Date';
  const from = `${r.eosOs.label ?? 'EOS OS record'} (record #${r.eosOs.recordId})`;
  return r.eosOsDiffers ? `${from}; the inventory has a different date` : from;
}

/** Where the EOS Hardware date comes from: the record, or the date typed for the model (2026-12-11). */
function eosHwSource(r) {
  if (!r.eosHw) return null;
  if (r.eosHw.source === 'model') return `No EOS Hardware record: the EOS date typed for ${r.eosHw.label ?? 'the model'}`;
  return `${r.eosHw.label ?? 'EOS Hardware record'} (record #${r.eosHw.recordId})`;
}

function cellFor(c, r) {
  if (c.type === 'eos') {
    const column = c.id;
    if (column === 'eosOs') return <EosDate date={r.eosOs?.date ?? null} status={r.status.eosOs} source={eosOsSource(r)} />;
    if (column === 'eosDb') return <EosDate date={r.eosDb?.date ?? null} status={r.status.eosDb} source={r.eosDb ? `${r.eosDb.label ?? 'EOS DB record'} (record #${r.eosDb.recordId})` : null} />;
    if (column === 'eosHw') return <EosDate date={r.eosHw?.date ?? null} status={r.status.eosHw} source={eosHwSource(r)} tag={r.eosHw?.source === 'model' ? <TypedTag className="ml-0" /> : undefined} />;
    if (column === 'eosNearest') return <EosDate date={r.eosNearest} status={r.status.eosNearest} />;
    return <EosDate date={r.eosOsDate} status={r.status.eosOsDate} raw={r.eosOsDateRaw} />;
  }
  const v = r[c.id];
  if (v === null || v === undefined || v === '') return null;
  if (c.type === 'int' || c.type === 'number') return <span className="num">{formatNumber(v)}</span>;
  return (
    <div title={String(v)} className={cn('max-w-[240px] truncate', c.type === 'ip' && 'font-mono text-[13px] leading-5')}>
      {String(v)}
    </div>
  );
}

function tableColumns(layout, from) {
  return layout.map((c, i) => {
    const first = i === 0;
    const numeric = c.type === 'int' || c.type === 'number';
    return {
      key: c.id,
      header: c.app ? <AppHeader label={c.header} /> : c.header,
      sortKey: c.sortKey,
      sticky: first,
      headClassName: cn('align-bottom pb-2', numeric && 'text-right', c.app && layout[i - 1] && !layout[i - 1].app && 'border-l'),
      className: cn(numeric && 'text-right', c.app && layout[i - 1] && !layout[i - 1].app && 'border-l'),
      skeleton: c.type === 'eos' ? 'w-24' : 'w-20',
      cell: (r) => {
        if (!first) return cellFor(c, r);
        const text = r[c.id] ?? rowLabel(r);
        return (
          <Link
            to={`/inventory/${r.id}`}
            state={{ from }}
            onClick={(e) => e.stopPropagation()}
            title={text}
            className={cn(
              'block max-w-[200px] truncate rounded-sm font-medium text-foreground underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50',
              c.type === 'ip' && r[c.id] && 'font-mono text-[13px] leading-5',
            )}
          >
            {text}
          </Link>
        );
      },
    };
  });
}

const PLACEHOLDER = Array.from({ length: 8 }, (_, i) => ({ key: `ph${i}`, header: '', cell: () => null, skeleton: 'w-24' }));

/** How many rows are in each EOS status; a tile filters the table to that status. */
function EosSummary({ view, summary, selected, onToggle }) {
  return (
    <section aria-label="EOS status" className="mb-4">
      <h2 className="mb-2 text-xs font-medium text-muted-foreground">
        By {VIEW_EOS[view].label}
        {summary && <span className="num"> · {summary.total.toLocaleString('en-US')} servers</span>}
      </h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {EOS_STATUS_ORDER.map((s) => {
          const active = selected.includes(s);
          return (
            <button
              key={s}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(s)}
              className={cn(
                'rounded-lg border bg-card px-3 py-2.5 text-left outline-none transition-colors hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring/50',
                active && 'border-primary ring-1 ring-primary',
              )}
            >
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span aria-hidden className={cn('size-2 rounded-full', EOS_STATUS_DOT[s])} />
                {EOS_STATUS_LABEL[s]}
              </div>
              <div className="num mt-1 text-xl font-semibold leading-none text-foreground">{summary ? summary[s].toLocaleString('en-US') : '–'}</div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function MobileCard({ row, view }) {
  const column = VIEW_EOS[view].column;
  const subject = view === 'db' ? [row.databaseType, row.databaseVersion].filter(Boolean).join(' ') : view === 'hardware' ? [row.vendorHardware, row.hardwareModel].filter(Boolean).join(' ') : row.operatingSystem;
  return (
    <div className="space-y-1">
      <div className="truncate font-medium">{rowLabel(row)}</div>
      <div className="truncate text-xs text-muted-foreground">
        {[row.hostname ? row.ipAddress : null, subject, row.application].filter(Boolean).join(' · ') || '—'}
      </div>
      <div className="text-xs">
        <EosDate date={eosValue(row, column)} status={row.status[column]} raw={column === 'eosOsDate' ? row.eosOsDateRaw : undefined} />
      </div>
    </div>
  );
}

export function InventoryPage({ view }) {
  const { can } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = `${location.pathname}${location.search}`;
  const filters = useUrlFilters(`inventory:${view}`, { sort: DEFAULT_SORT[view] }, INVENTORY_FILTER_KEYS);
  const [creating, setCreating] = useState(false);

  const params = { ...filters.apiParams, view, page: filters.page, pageSize: filters.pageSize, sort: filters.sort ?? undefined, dir: filters.dir ?? undefined };
  // Bulk delete (2026-12-09): ticks are kept while paging and cleared when the filters or the tab change.
  const canDelete = can('records.edit');
  const selection = useRowSelection(JSON.stringify({ ...params, page: undefined, pageSize: undefined, sort: undefined, dir: undefined }), rowLabel);
  const list = useQuery({
    queryKey: ['inventory', params],
    queryFn: () => api.get(`/inventory${toQuery(params)}`),
    placeholderData: keepPreviousData,
  });
  const layout = useQuery({
    queryKey: ['inventory-layout', view],
    queryFn: () => api.get(`/inventory/layout${toQuery({ view })}`),
    staleTime: 60_000,
  });
  const options = useQuery({
    // Options follow the other active filters (2026-12-09).
    queryKey: ['inventory-filter-options', view, filters.apiParams],
    queryFn: () => api.get(`/inventory/filter-options${toQuery({ ...filters.apiParams, view })}`),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
  const columns = useMemo(() => (layout.data ? tableColumns(layout.data.columns, from) : PLACEHOLDER), [layout.data, from]);
  const selectedStatus = filters.multi.eosStatus ?? [];
  const toggleStatus = (s) => filters.setMulti('eosStatus', selectedStatus.includes(s) ? selectedStatus.filter((x) => x !== s) : [...selectedStatus, s]);

  const empty =
    filters.activeCount === 0 ? (
      <EmptyState
        icon={Server}
        title={view === 'server' ? 'No inventory yet' : `No ${VIEW_TITLE[view].toLowerCase()} servers in the inventory`}
        description={
          view === 'server'
            ? can('import.run')
              ? 'Import the CMDB file (IP Address … Version) from Import CMDB.'
              : 'The Capacity Management team has not imported the CMDB yet.'
            : view === 'db'
              ? 'A server appears here when its Function is "Database" or its Database Type is filled.'
              : 'A server appears here when Is Virtual is "Physic".'
        }
        action={
          view === 'server' && can('import.view') ? (
            <Button asChild>
              <Link to="/inventory/import">
                <FileUp />
                Import CMDB
              </Link>
            </Button>
          ) : undefined
        }
      />
    ) : undefined;

  return (
    <>
      <PageHeader
        eyebrow="Inventory"
        title={VIEW_TITLE[view]}
        description={VIEW_DESCRIPTION[view]}
        actions={
          // Importing is done from Inventory → Import CMDB (2026-12-11).
          view === 'hardware' || can('records.edit') ? (
            <>
              {view === 'hardware' && (
                <Button size="sm" variant="outline" asChild>
                  <Link to="/inventory/hardware/models">
                    <Library />
                    Model EOS reference
                  </Link>
                </Button>
              )}
              {can('records.edit') && (
                <Button size="sm" onClick={() => setCreating(true)}>
                  <Plus />
                  Add to inventory
                </Button>
              )}
            </>
          ) : undefined
        }
      />
      <nav aria-label="Inventory views" className="-mt-1 mb-4 flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--color-border)] scrollbar-thin">
        {VIEWS.map((v) => (
          <NavLink
            key={v}
            to={VIEW_PATH[v]}
            end
            className={({ isActive }) =>
              cn(
                'whitespace-nowrap border-b-2 px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50',
                isActive ? 'border-primary font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
              )
            }
          >
            {VIEW_NAV[v]}
          </NavLink>
        ))}
      </nav>
      <EosSummary view={view} summary={list.data?.summary} selected={selectedStatus} onToggle={toggleStatus} />
      <div className="rounded-lg border bg-card">
        <div className="border-b p-3">
          <FilterBar
            category={null}
            defs={INVENTORY_FILTERS}
            primaryKeys={INVENTORY_PRIMARY[view]}
            dateRange={false}
            noun={{ one: 'server', many: 'servers' }}
            filters={filters}
            options={options.data}
            optionsLoading={options.isLoading}
            searchPlaceholder="Search fullname, hostname, IP, application, OS…"
            total={list.data?.total}
            actions={
              <>
                {canDelete && <BulkDeleteButton selection={selection} />}
                {can('reports.export') && <ExportButton path="/inventory/export" params={{ ...filters.apiParams, view, ...(filters.sort ? { sort: filters.sort } : {}), ...(filters.dir ? { dir: filters.dir } : {}) }} label={`Inventory-${VIEW_NAV[view]}`} />}
              </>
            }
          />
        </div>
        {canDelete && <BulkDeleteBar selection={selection} path="/inventory" noun={['row', 'rows']} detail="Each row goes together with its original cells." />}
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
          sort={filters.sort ?? DEFAULT_SORT[view]}
          dir={filters.dir ?? (filters.sort === 'updatedAt' ? 'desc' : 'asc')}
          onSort={filters.toggleSort}
          onRowClick={(r) => navigate(`/inventory/${r.id}`, { state: { from } })}
          selection={canDelete && selection.active ? selection : undefined}
          mobileCard={(r) => <MobileCard row={r} view={view} />}
          empty={empty}
          minWidth={Math.max(1040, columns.length * 120)}
        />
        {list.data && list.data.total > 0 && (
          <Pagination page={filters.page} pageSize={filters.pageSize} total={list.data.total} onPage={filters.setPage} onPageSize={filters.setPageSize} noun="servers" />
        )}
      </div>
      {creating && <InventoryFormDialog open onOpenChange={setCreating} defaults={ADD_DEFAULTS[view]} fromView={VIEW_NAV[view]} onSaved={(id) => navigate(`/inventory/${id}`, { state: { from } })} />}
    </>
  );
}
