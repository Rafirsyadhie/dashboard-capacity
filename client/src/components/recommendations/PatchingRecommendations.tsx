import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronDown, Info, Lightbulb } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { PriorityBadge, StatusBadge } from '@/components/common/badges';
import { Pagination } from '@/components/common/DataTable';
import { FilterBar } from '@/components/common/FilterBar';
import { EmptyState, ErrorState, PageHeader } from '@/components/common/states';
import { SlaDate } from '@/components/patching/SlaDate';
import { EditRulesLink } from '@/components/recommendations/EditRulesLink';
import { RecommendationTabs } from '@/components/recommendations/RecommendationTabs';
import { ScoreReasons } from '@/components/recommendations/ScoreReasons';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { api, toQuery } from '@/lib/api';
import { useUrlFilters } from '@/lib/filters';
import { formatDate, type Priority } from '@/lib/format';
import {
  PATCHING_FILTER_KEYS,
  PATCHING_FILTERS,
  PATCHING_PRIMARY,
  type PatchingHostRecommendation,
  type PatchingPriorityRules,
  type PatchingRecommendations as Data,
} from '@/lib/patching';
import type { FilterOptions } from '@/lib/types';
import { cn } from '@/lib/utils';

/*
 * Recommendations → Patching (decided 2026-11-26): one recommendation per host (ip), with the
 * priority of its highest finding, the earliest SLA due of its open findings, written next steps
 * and the findings themselves. "Include completed" also shows hosts whose findings are all
 * resolved (Status Done), like the EOS tab.
 */

const GRID = 'md:grid-cols-[96px_minmax(0,1.1fr)_minmax(0,1.7fr)_140px_32px]';

function RulesDialog({ open, onOpenChange, rules }: { open: boolean; onOpenChange: (o: boolean) => void; rules: PatchingPriorityRules | undefined }) {
  if (!rules) return null;
  const p = rules.points;
  const ph = rules.phases;
  const t = rules.timing;
  const rows: [string, string][] = [
    ['SLA overdue', `+${p.phase.PASSED}`],
    [`Urgent: ${ph.urgentFromMonths}+ months since First Seen`, `+${p.phase.URGENT}`],
    [`Upcoming: ${ph.upcomingFromMonths}–${ph.urgentFromMonths} months since First Seen`, `+${p.phase.UPCOMING}`],
    [`Planned: under ${ph.upcomingFromMonths} months since First Seen`, `+${p.phase.PLANNED}`],
    ['No SLA date (First Seen or SLA CISO empty)', `+${p.phase.NO_DATE}`],
    ['Priority CISO Critical / High / Medium / Low / other or blank', `+${p.ciso.critical} / +${p.ciso.high} / +${p.ciso.medium} / +${p.ciso.low} / +${p.ciso.other}`],
    ['Tindak Lanjut blank', `+${p.noTindakLanjut}`],
    ['Timeline missed', `+${p.timelinePassed}`],
    ['Start overdue: the suggested start has passed and work has not started', `+${p.startPassedNotStarted}`],
    ['Status value not recognised', `+${p.unmappedStatus}`],
  ];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>How Patching priorities are calculated</DialogTitle>
          <DialogDescription>
            Each finding gets a score from its own columns; a host takes the priority of its highest finding. The same findings on the same day always give the same result.
          </DialogDescription>
        </DialogHeader>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Score points per finding</h3>
          <table className="w-full text-sm">
            <tbody>
              {rows.map(([k, v]) => (
                <tr key={k} className="border-b last:border-0">
                  <td className="py-1.5">{k}</td>
                  <td className="num py-1.5 text-right font-medium">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground">
            Action timing: start {t.startMonths} months after First Seen ({Math.max(0, t.startMonths - t.criticalEarlierMonths)} for Priority CISO Critical or High), finish {t.finishBufferDays} days before the SLA due.
            Priority: Critical ≥ {rules.cutoffs.critical}, High ≥ {rules.cutoffs.high}, Medium ≥ {rules.cutoffs.medium}, otherwise Low. A completed finding (Status Done) scores 0. SLA due = First Seen + SLA CISO days.
          </p>
        </section>
        <EditRulesLink type="patching" />
      </DialogContent>
    </Dialog>
  );
}

/** "4 open · 1 SLA overdue · 2 Timeline missed · …": each part has its own colour (2026-11-30). */
function Summary({ c }: { c: PatchingHostRecommendation['counts'] }) {
  const parts: [string, string][] = [[c.open === c.total ? `${c.open} open` : `${c.open} open of ${c.total}`, 'text-muted-foreground']];
  if (c.slaPassed) parts.push([`${c.slaPassed} SLA overdue`, 'font-medium text-sev-critical']);
  if (c.overdue) parts.push([`${c.overdue} Timeline missed`, 'font-medium text-st-overdue']);
  if (c.noTindakLanjut) parts.push([`${c.noTindakLanjut} without Tindak Lanjut`, 'text-muted-foreground']);
  return (
    <>
      {parts.map(([text, tone], i) => (
        <span key={text}>
          {i > 0 && <span className="text-muted-foreground"> · </span>}
          <span className={tone}>{text}</span>
        </span>
      ))}
    </>
  );
}

function HostRow({ row, from }: { row: PatchingHostRecommendation; from: string }) {
  const [open, setOpen] = useState(false);
  const owner = [row.appNames.join(', '), row.pics.join(', ') || row.departments.join(', ')].filter(Boolean).join(' · ');
  const hostLink = row.host ? `/monitoring/patching?${new URLSearchParams({ ip: row.host }).toString()}` : null;
  const topReason = row.reasons[0]?.label;
  return (
    <li className="border-b last:border-0">
      <div className={cn('grid gap-x-4 gap-y-2 px-4 py-3 md:items-start', GRID)}>
        <div className="flex items-center gap-2 md:block">
          <PriorityBadge priority={row.priority} />
          <div className="num text-[11px] text-muted-foreground md:mt-1">Score {row.score}</div>
        </div>
        <div className="min-w-0">
          {hostLink ? (
            <Link to={hostLink} state={{ from }} className="block truncate font-mono text-[13px] font-medium leading-5 hover:underline" title="Open this host's findings on the Patching page">
              {row.host}
            </Link>
          ) : (
            <span className="font-medium text-muted-foreground">No IP Address</span>
          )}
          <div className="mt-0.5 truncate text-xs text-muted-foreground" title={owner}>
            {owner || '—'}
          </div>
          <div className="mt-1.5 text-xs">
            {row.allResolved ? <StatusBadge status="COMPLETED" patching /> : <span><Summary c={row.counts} /></span>}
          </div>
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium">{row.nextSteps[0]}</p>
          {row.nextSteps[1] && <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{row.nextSteps[1]}</p>}
          {topReason && !row.allResolved && <p className="mt-1 truncate text-xs text-muted-foreground">Main reason: {topReason}</p>}
        </div>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs md:grid-cols-1">
          <div>
            <dt className="text-muted-foreground">Earliest SLA due</dt>
            <dd className="font-medium">{row.slaStatus && row.slaStatus !== 'RESOLVED' ? <SlaDate date={row.slaDue} status={row.slaStatus} /> : '—'}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Findings</dt>
            <dd className="num font-medium">{row.counts.total.toLocaleString('en-US')}</dd>
          </div>
        </dl>
        <Button variant="ghost" size="icon-sm" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? 'Hide details' : 'Show next steps and findings'} className="justify-self-end">
          <ChevronDown className={cn('transition-transform', open && 'rotate-180')} />
        </Button>
      </div>
      {open && (
        <div className="grid gap-x-8 gap-y-6 border-t bg-muted/30 px-4 py-5 md:grid-cols-2 md:pl-[128px]">
          <div className="min-w-0 space-y-5">
            <section>
              <h4 className="mb-2 text-xs font-semibold text-muted-foreground">Next steps</h4>
              <ol className="space-y-2 text-sm">
                {row.nextSteps.map((s, i) => (
                  <li key={s} className="flex gap-2.5">
                    <span aria-hidden className="num mt-px flex size-5 shrink-0 items-center justify-center rounded-full border bg-card text-[11px] font-medium text-muted-foreground">
                      {i + 1}
                    </span>
                    <span className="leading-5">{s}</span>
                  </li>
                ))}
              </ol>
            </section>
            {row.reasons.length > 0 && (
              <section>
                <h4 className="mb-2 text-xs font-semibold text-muted-foreground">Why this priority</h4>
                <ScoreReasons
                  intro={
                    <>
                      From its highest finding:{' '}
                      <Link to={`/monitoring/patching/${row.topFindingId}`} state={{ from }} className="text-foreground underline underline-offset-2">
                        {row.topFindingName ?? `Finding #${row.topFindingId}`}
                      </Link>
                    </>
                  }
                  reasons={row.reasons}
                  score={row.score}
                  priority={row.priority}
                />
              </section>
            )}
          </div>
          <section className="min-w-0">
            <h4 className="mb-2 text-xs font-semibold text-muted-foreground">Findings on this host ({row.findings.length})</h4>
            <ul className="divide-y rounded-md border bg-card text-sm">
              {row.findings.map((f) => (
                <li key={f.id} className="grid grid-cols-[76px_minmax(0,1fr)] items-start gap-x-3 gap-y-1.5 px-3 py-2.5 sm:grid-cols-[76px_minmax(0,1fr)_auto]">
                  <div>
                    <PriorityBadge priority={f.priority} />
                    <div className="num mt-1 text-[11px] text-muted-foreground">Score {f.priorityScore}</div>
                  </div>
                  <div className="min-w-0">
                    <Link to={`/monitoring/patching/${f.id}`} state={{ from }} className="line-clamp-2 font-medium leading-5 hover:underline" title={f.pluginName ?? undefined}>
                      {f.pluginName ?? `Finding #${f.id}`}
                    </Link>
                    <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
                      <div className="flex items-center gap-1 whitespace-nowrap">
                        <dt className="text-muted-foreground">SLA due</dt>
                        <dd>{f.slaStatus === 'RESOLVED' ? <span className="num text-muted-foreground">{formatDate(f.slaDue)}</span> : <SlaDate date={f.slaDue} status={f.slaStatus} />}</dd>
                      </div>
                      <div className="flex items-center gap-1 whitespace-nowrap">
                        <dt className="text-muted-foreground">Tindak Lanjut</dt>
                        <dd className={f.tindakLanjut ? undefined : 'text-sev-high'}>{f.tindakLanjut ?? 'not set'}</dd>
                      </div>
                      {f.timeline && (
                        <div className="flex items-center gap-1 whitespace-nowrap">
                          <dt className="text-muted-foreground">Timeline</dt>
                          <dd className="num">{formatDate(f.timeline)}</dd>
                        </div>
                      )}
                    </dl>
                  </div>
                  <StatusBadge status={f.actionStatus} patching className="col-start-2 justify-self-start sm:col-start-auto sm:mt-0.5" />
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </li>
  );
}

export function PatchingRecommendations() {
  const location = useLocation();
  const [sp, setSp] = useSearchParams();
  const filters = useUrlFilters('recommendations-patching', {}, PATCHING_FILTER_KEYS);
  const [rulesOpen, setRulesOpen] = useState(false);
  const includeCompleted = sp.get('includeCompleted') === 'true';
  const params = { ...filters.apiParams, includeCompleted: includeCompleted ? 'true' : undefined, page: filters.page, pageSize: filters.pageSize };
  const list = useQuery({ queryKey: ['patching-recommendations', params], queryFn: () => api.get<Data>(`/patching/recommendations${toQuery(params)}`), placeholderData: keepPreviousData });
  const options = useQuery({ queryKey: ['patching-filter-options'], queryFn: () => api.get<FilterOptions>('/patching/filter-options'), staleTime: 60_000 });
  const rules = useQuery({ queryKey: ['patching-rules'], queryFn: () => api.get<PatchingPriorityRules>('/patching/recommendations/rules'), staleTime: Infinity });
  const from = `${location.pathname}${location.search}`;
  const priorityFilter = filters.multi.priority ?? [];
  const setIncludeCompleted = (on: boolean) =>
    setSp(
      (prev) => {
        const n = new URLSearchParams(prev);
        if (on) n.set('includeCompleted', 'true');
        else n.delete('includeCompleted');
        n.delete('page');
        return n;
      },
      { replace: true },
    );

  return (
    <>
      <PageHeader
        title="Recommendations"
        description="What to patch first on each host, by when, and why: one recommendation per IP Address, from the findings' own columns."
        actions={
          <Button variant="outline" size="sm" onClick={() => setRulesOpen(true)}>
            <Info />
            How priorities are calculated
          </Button>
        }
      />
      <RecommendationTabs />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4" role="group" aria-label="Filter by priority">
        {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as Priority[]).map((p) => {
          const n = list.data?.byPriority[p] ?? 0;
          const active = priorityFilter.includes(p);
          return (
            <button
              key={p}
              type="button"
              aria-pressed={active}
              onClick={() => filters.setMulti('priority', active ? priorityFilter.filter((x) => x !== p) : [...priorityFilter, p])}
              className={cn(
                'flex items-center justify-between rounded-lg border bg-card px-4 py-3 text-left outline-none transition-colors hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring/50',
                active && 'border-primary/50 bg-accent',
              )}
            >
              <span>
                <PriorityBadge priority={p} />
              </span>
              <span className="text-2xl font-semibold">{list.data ? n.toLocaleString('en-US') : '—'}</span>
            </button>
          );
        })}
      </div>

      <div className="rounded-lg border bg-card">
        <div className="border-b p-3">
          <FilterBar
            category={null}
            defs={PATCHING_FILTERS}
            primaryKeys={PATCHING_PRIMARY}
            dateRange={false}
            noun={{ one: 'host', many: 'hosts' }}
            filters={filters}
            options={options.data}
            optionsLoading={options.isLoading}
            searchPlaceholder="Search IP Address, App Name, Plugin Name, PIC, Remark…"
            total={list.data?.total}
            actions={
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Switch checked={includeCompleted} onCheckedChange={setIncludeCompleted} aria-label="Include completed" />
                Include completed
              </label>
            }
          />
        </div>
        <div className={cn('hidden gap-x-4 border-b bg-muted/60 px-4 py-2 text-xs font-medium text-muted-foreground md:grid', GRID)}>
          <span>Priority</span>
          <span>Host · application · PIC</span>
          <span>Recommended next action</span>
          <span>Timing</span>
          <span />
        </div>
        {list.error && !list.data && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
        {list.isLoading && (
          <ul>
            {Array.from({ length: 6 }).map((_, i) => (
              <li key={i} className="grid gap-4 border-b px-4 py-4 md:grid-cols-[96px_1.1fr_1.7fr_140px]">
                <Skeleton className="h-5 w-16" />
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </li>
            ))}
          </ul>
        )}
        {list.data && list.data.items.length === 0 && (
          <EmptyState
            icon={Lightbulb}
            title="No hosts match"
            description={includeCompleted ? 'Adjust the filters to see more hosts.' : 'No host with open findings matches these filters. Turn on “Include completed” or clear filters.'}
          />
        )}
        {list.data && list.data.items.length > 0 && (
          <ul className={cn('transition-opacity', list.isFetching && 'opacity-70')}>
            {list.data.items.map((r) => (
              <HostRow key={r.host ?? '—'} row={r} from={from} />
            ))}
          </ul>
        )}
        {list.data?.truncated && <p className="border-t px-4 py-2 text-xs text-sev-high">Only the first 50,000 matching findings were grouped. Narrow the filters to see every host.</p>}
        {list.data && list.data.total > 0 && <Pagination page={filters.page} pageSize={filters.pageSize} total={list.data.total} onPage={filters.setPage} onPageSize={filters.setPageSize} noun="hosts" />}
      </div>
      <RulesDialog open={rulesOpen} onOpenChange={setRulesOpen} rules={rules.data} />
    </>
  );
}
