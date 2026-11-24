import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ClipboardCheck, Pencil } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { CategoryTag, MitigationLabel, PriorityBadge, StatusBadge } from '@/components/common/badges';
import { DataTable, Pagination, type Column } from '@/components/common/DataTable';
import { FilterBar } from '@/components/common/FilterBar';
import { EMPTY_TOKEN } from '@/components/common/MultiSelect';
import { EmptyState, NoDataYet, PageHeader } from '@/components/common/states';
import { Term } from '@/components/common/Term';
import { ActionDialog } from '@/components/records/ActionDialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { api, toQuery } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useUrlFilters } from '@/lib/filters';
import { formatDate, formatDateTime, formatRelativeDays, type ActionStatus, type Category, type DisplayStatus, type Mitigation, type Priority } from '@/lib/format';
import type { ActionItem, FilterOption, FilterOptions } from '@/lib/types';
import { cn } from '@/lib/utils';

interface FollowUpItem {
  id: number;
  isPrimary: boolean;
  title: string | null;
  mitigationType: Mitigation;
  tindakLanjutRaw: string | null;
  targetDate: string | null;
  daysToTarget: number | null;
  status: ActionStatus;
  sourceStatus: string | null;
  displayStatus: DisplayStatus;
  progressPercent: number;
  responsiblePic: string | null;
  responsibleTeam: string | null;
  remark: string | null;
  escalationTrigger: string | null;
  waktuPelaporanTindakLanjut: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
  record: { id: number; category: Category; assetName: string | null; ip: string | null; application: string | null; criticality: string | null; pic: string | null; supportGroup: string | null; eosDate: string | null; daysToEos: number | null; priority: Priority | null; label: string | null };
}

const VIEWS = [
  { key: 'all', label: 'All follow-ups', count: 'total' },
  { key: 'overdue', label: 'Overdue', count: 'overdue' },
  { key: 'attention', label: 'Requires attention', count: 'attention' },
  { key: 'escalated', label: 'Escalated', count: 'escalated' },
  { key: 'dueSoon', label: 'Due in 30 days', count: 'dueSoon' },
  { key: 'completed', label: 'Completed', count: 'completed' },
] as const;

const VIEW_HELP: Record<string, string> = {
  all: 'Every follow-up action: the workbook follow-up of each record plus additional actions added by the team.',
  overdue: 'Target date passed and not completed. Overdue is derived from the date — statuses are never changed automatically.',
  attention: 'Open follow-ups without a clear action plan: no decision, no target date, an unmapped status, or “Tidak ada kejelasan”.',
  escalated: 'Open follow-ups with an escalation trigger recorded.',
  dueSoon: 'Open follow-ups whose target date falls in the next 30 days.',
  completed: 'Follow-ups recorded as completed.',
};

/**
 * Values come from the whole dataset (so every value stays pickable); counts come from
 * the current tab and filters (so a count matches the rows shown when it is ticked).
 * A value with no follow-ups in this context shows 0.
 */
function withContextCounts(all: FilterOptions | undefined, context: FilterOptions | undefined): FilterOptions | undefined {
  if (!all || !context) return all;
  const merged: FilterOptions = { ...all };
  for (const [key, ctx] of Object.entries(context)) {
    const counts = new Map(ctx.map((o) => [o.value, o.count]));
    const known = all[key] ?? [];
    const extra = ctx.filter((o) => o.value !== EMPTY_TOKEN && !known.some((k) => k.value === o.value));
    const values: FilterOption[] = [...known, ...extra].map((o) => ({ ...o, count: counts.get(o.value) ?? 0 }));
    merged[key] = [...values, { value: EMPTY_TOKEN, label: '(blank)', count: counts.get(EMPTY_TOKEN) ?? 0 }];
  }
  return merged;
}

function toActionItem(i: FollowUpItem): ActionItem {
  return {
    id: i.id,
    eosRecordId: i.record.id,
    isPrimary: i.isPrimary,
    title: i.title,
    mitigationType: i.mitigationType,
    tindakLanjutRaw: i.tindakLanjutRaw,
    targetDate: i.targetDate,
    targetDateRaw: null,
    status: i.status,
    statusOrigin: 'MANUAL',
    sourceStatus: i.sourceStatus,
    progressPercent: i.progressPercent,
    responsiblePic: i.responsiblePic,
    responsibleTeam: i.responsibleTeam,
    remark: i.remark,
    escalationTrigger: i.escalationTrigger,
    waktuPelaporanTindakLanjut: i.waktuPelaporanTindakLanjut,
    completedAt: null,
    updatedAt: i.updatedAt ?? '',
    updatedByName: i.updatedBy,
    historyCount: 0,
  };
}

export function FollowUpPage() {
  const { can } = useAuth();
  const location = useLocation();
  const [sp, setSp] = useSearchParams();
  const filters = useUrlFilters('follow-up', { sort: 'targetDate' });
  const [editing, setEditing] = useState<FollowUpItem | null>(null);
  const view = VIEWS.find((v) => v.key === sp.get('view'))?.key ?? 'all';
  const from = `${location.pathname}${location.search}`;

  const params = { ...filters.apiParams, view, page: filters.page, pageSize: filters.pageSize, sort: filters.sort ?? 'targetDate', dir: filters.dir ?? undefined };
  const list = useQuery({ queryKey: ['follow-up', params], queryFn: () => api.get<{ total: number; items: FollowUpItem[] }>(`/actions${toQuery(params)}`), placeholderData: keepPreviousData });
  const summary = useQuery({ queryKey: ['follow-up-summary', filters.apiParams], queryFn: () => api.get<Record<string, number>>(`/actions/summary${toQuery(filters.apiParams)}`), placeholderData: keepPreviousData });
  const options = useQuery({ queryKey: ['filter-options', 'ALL'], queryFn: () => api.get<FilterOptions>('/records/filter-options'), staleTime: 60_000 });
  const contextParams = { ...filters.apiParams, view };
  const contextOptions = useQuery({ queryKey: ['follow-up-filter-options', contextParams], queryFn: () => api.get<FilterOptions>(`/actions/filter-options${toQuery(contextParams)}`), placeholderData: keepPreviousData });
  const filterOptions = withContextCounts(options.data, contextOptions.data);

  const setView = (v: string) =>
    setSp(
      (prev) => {
        const n = new URLSearchParams(prev);
        if (v === 'all') n.delete('view');
        else n.set('view', v);
        n.delete('page');
        return n;
      },
      { replace: true },
    );

  const columns: Column<FollowUpItem>[] = [
    {
      key: 'record',
      header: 'Record',
      cell: (i) => (
        <div className="min-w-0 max-w-[230px]">
          <div className="flex items-center gap-1.5">
            <CategoryTag category={i.record.category} />
            <Link to={`/records/${i.record.id}`} state={{ from }} onClick={(e) => e.stopPropagation()} className="truncate font-medium hover:underline">
              {i.record.assetName ?? i.record.ip ?? `Record #${i.record.id}`}
            </Link>
          </div>
          <div className="truncate text-xs text-muted-foreground">
            {i.record.label || '—'}
            {i.record.application ? ` · ${i.record.application}` : ''}
          </div>
        </div>
      ),
      skeleton: 'w-44',
    },
    {
      key: 'action',
      header: 'Action',
      cell: (i) => (
        <div className="max-w-[170px]">
          <div className="truncate">{i.isPrimary ? 'EOS follow-up' : i.title}</div>
          <div className="text-xs">
            <MitigationLabel type={i.mitigationType} raw={i.tindakLanjutRaw} />
          </div>
        </div>
      ),
      skeleton: 'w-28',
    },
    {
      key: 'target',
      header: <Term term="Timeline">Target date</Term>,
      sortKey: 'targetDate',
      cell: (i) => (
        <div className="whitespace-nowrap">
          <div className="num">{formatDate(i.targetDate)}</div>
          <div className={cn('num text-xs', i.displayStatus === 'OVERDUE' ? 'text-st-overdue' : 'text-muted-foreground')}>{i.targetDate ? formatRelativeDays(i.daysToTarget) : 'Not set'}</div>
        </div>
      ),
      skeleton: 'w-20',
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      cell: (i) => (
        <div>
          <StatusBadge status={i.displayStatus} />
          {i.sourceStatus && <div className="mt-0.5 max-w-[150px] truncate text-[11px] text-muted-foreground">Workbook: “{i.sourceStatus}”</div>}
        </div>
      ),
      skeleton: 'w-20',
    },
    {
      key: 'progress',
      header: 'Progress',
      cell: (i) => (
        <div className="flex w-24 items-center gap-2">
          <Progress value={i.progressPercent} className="h-1.5" aria-label="Progress" />
          <span className="num w-8 text-right text-xs text-muted-foreground">{i.progressPercent}%</span>
        </div>
      ),
      skeleton: 'w-20',
    },
    {
      key: 'owner',
      header: 'Responsible',
      cell: (i) => (
        <div className="max-w-[150px]">
          <div className="truncate">{i.responsiblePic ?? i.record.pic ?? '—'}</div>
          <div className="truncate text-xs text-muted-foreground">{i.responsibleTeam ?? i.record.supportGroup ?? ''}</div>
        </div>
      ),
      skeleton: 'w-24',
    },
    {
      key: 'escalation',
      header: <Term term="Escalation Trigger">Escalation</Term>,
      cell: (i) => <div className="max-w-[140px] text-xs">{i.escalationTrigger ?? <span className="text-muted-foreground">—</span>}</div>,
      skeleton: 'w-20',
    },
    {
      key: 'eos',
      header: 'EOS · priority',
      sortKey: 'eosDate',
      cell: (i) => (
        <div className="whitespace-nowrap">
          <PriorityBadge priority={i.record.priority} />
          <div className={cn('num mt-0.5 text-xs', i.record.daysToEos !== null && i.record.daysToEos < 0 ? 'text-sev-critical' : 'text-muted-foreground')}>EOS {formatDate(i.record.eosDate)}</div>
        </div>
      ),
      skeleton: 'w-20',
    },
    {
      key: 'edit',
      header: <span className="sr-only">Update</span>,
      cell: (i) =>
        can('actions.edit') ? (
          <Button
            variant="outline"
            size="xs"
            onClick={(e) => {
              e.stopPropagation();
              setEditing(i);
            }}
          >
            <Pencil />
            Update
          </Button>
        ) : (
          <span className="text-[11px] text-muted-foreground" title={i.updatedAt ? formatDateTime(i.updatedAt) : ''}>
            {i.updatedBy ?? ''}
          </span>
        ),
    },
  ];

  return (
    <>
      <PageHeader title="Follow-up Management" description="Track every EOS mitigation action: who owns it, when it is due, how far it has progressed, and what is blocking it." />

      <div className="mb-3 flex gap-1 overflow-x-auto border-b scrollbar-thin" role="tablist" aria-label="Follow-up views">
        {VIEWS.map((v) => {
          const n = summary.data?.[v.count];
          const active = view === v.key;
          return (
            <button
              key={v.key}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setView(v.key)}
              className={cn(
                '-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                active ? 'border-primary font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {v.label}
              {n !== undefined && (
                <span className={cn('num rounded-sm px-1 text-xs', active ? 'bg-primary text-primary-foreground' : 'bg-muted', v.key === 'overdue' && n > 0 && !active && 'bg-st-overdue-soft text-st-overdue')}>
                  {n.toLocaleString('en-US')}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="mb-4 text-sm text-muted-foreground">{VIEW_HELP[view]}</p>

      <div className="rounded-lg border bg-card">
        <div className="border-b p-3">
          <FilterBar category={null} filters={filters} options={filterOptions} optionsLoading={options.isLoading} searchPlaceholder="Search name, IP, application" total={list.data?.total} />
        </div>
        <DataTable
          minWidth={1100}
          columns={columns}
          rows={list.data?.items}
          rowKey={(i) => i.id}
          loading={list.isLoading}
          fetching={list.isFetching}
          error={list.error}
          onRetry={() => list.refetch()}
          sort={filters.sort ?? 'targetDate'}
          dir={filters.dir ?? 'asc'}
          onSort={filters.toggleSort}
          empty={
            summary.data?.total === 0 && filters.activeCount === 0 ? (
              <NoDataYet what="follow-ups" />
            ) : (
              <EmptyState icon={ClipboardCheck} title="No follow-ups in this view" description="Nothing matches this view and the current filters." />
            )
          }
          mobileCard={(i) => (
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <Link to={`/records/${i.record.id}`} state={{ from }} className="min-w-0 truncate font-medium">
                  {i.record.assetName ?? i.record.ip}
                </Link>
                <StatusBadge status={i.displayStatus} />
              </div>
              <div className="text-xs text-muted-foreground">
                {i.isPrimary ? 'EOS follow-up' : i.title} · Target {formatDate(i.targetDate)}
              </div>
              {can('actions.edit') && (
                <Button variant="outline" size="xs" onClick={() => setEditing(i)}>
                  Update
                </Button>
              )}
            </div>
          )}
        />
        {list.data && list.data.total > 0 && <Pagination page={filters.page} pageSize={filters.pageSize} total={list.data.total} onPage={filters.setPage} onPageSize={filters.setPageSize} noun="follow-ups" />}
      </div>
      {editing && <ActionDialog recordId={editing.record.id} action={toActionItem(editing)} open onOpenChange={(o) => !o && setEditing(null)} />}
    </>
  );
}
