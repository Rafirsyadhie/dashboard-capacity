import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronDown, Info, Lightbulb } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { CategoryTag, PhaseLabel, PriorityBadge, StatusBadge } from '@/components/common/badges';
import { Pagination } from '@/components/common/DataTable';
import { FilterBar } from '@/components/common/FilterBar';
import { EmptyState, ErrorState, NoDataYet, PageHeader } from '@/components/common/states';
import { PatchingRecommendations } from '@/components/recommendations/PatchingRecommendations';
import { RecommendationTabs } from '@/components/recommendations/RecommendationTabs';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { api, toQuery } from '@/lib/api';
import { useUrlFilters } from '@/lib/filters';
import { CATEGORY_LABEL, formatDate, formatRelativeDays, MITIGATION_LABEL, type Category, type Priority } from '@/lib/format';
import type { FilterOptions, Paged, RecordRow } from '@/lib/types';
import { cn } from '@/lib/utils';

interface RulesData {
  thresholds: Record<Category, { immediateMonths: number; mediumTermMonths: number; longTermMonths: number; baseLeadMonths: number; criticalExtraLeadMonths: number; completionBufferDays: number }>;
  cutoffs: { critical: number; high: number; medium: number };
  rulesVersion: number;
  approachingWindowMonths: number;
  points: {
    phase: Record<string, number>;
    criticality: Record<string, number>;
    production: number;
    noDecisionNear: number;
    noDecisionFar: number;
    noTargetDate: number;
    overdue: number;
    targetAfterEos: number;
    startPassedNotStarted: number;
    unmappedStatus: number;
  };
  generalRisks: Record<Category, string[]>;
  riskDisclaimer: string;
}

const CATEGORY_FILTER_OPTIONS = [
  { value: 'OS', label: 'Operating System', count: NaN },
  { value: 'DB', label: 'Database', count: NaN },
  { value: 'HW', label: 'Hardware', count: NaN },
];

function RulesDialog({ open, onOpenChange, rules }: { open: boolean; onOpenChange: (o: boolean) => void; rules: RulesData | undefined }) {
  if (!rules) return null;
  const p = rules.points;
  const rows: [string, string][] = [
    ['EOS date already passed', `+${p.phase.REACHED}`],
    ['EOS inside the immediate window', `+${p.phase.IMMEDIATE}`],
    ['EOS inside the medium-term window', `+${p.phase.MEDIUM_TERM}`],
    ['EOS inside the long-term window', `+${p.phase.LONG_TERM}`],
    ['EOS date missing', `+${p.phase.NO_DATE}`],
    ['Criticality High / Medium / Low / not recorded', `+${p.criticality.HIGH} / +${p.criticality.MEDIUM} / +${p.criticality.LOW} / +${p.criticality.UNKNOWN}`],
    ['Production system environment', `+${p.production}`],
    ['No mitigation decision (near / far from EOS)', `+${p.noDecisionNear} / +${p.noDecisionFar}`],
    ['Decision recorded but no target date', `+${p.noTargetDate}`],
    ['Target date passed (overdue)', `+${p.overdue}`],
    ['Target date after the EOS date', `+${p.targetAfterEos}`],
    ['Recommended start passed, work not started', `+${p.startPassedNotStarted}`],
    ['Status value not mapped', `+${p.unmappedStatus}`],
  ];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>How priorities are calculated</DialogTitle>
          <DialogDescription>
            Deterministic rules, version {rules.rulesVersion}. The same inputs always give the same result, and every point is listed on the record. Thresholds are set by administrators in Settings and are not company policy.
          </DialogDescription>
        </DialogHeader>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Time windows before EOS (months)</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-1.5 font-medium">Category</th>
                <th className="py-1.5 text-right font-medium">Immediate</th>
                <th className="py-1.5 text-right font-medium">Medium-term</th>
                <th className="py-1.5 text-right font-medium">Long-term</th>
                <th className="py-1.5 text-right font-medium">Start lead time</th>
              </tr>
            </thead>
            <tbody>
              {(['OS', 'DB', 'HW'] as Category[]).map((c) => {
                const t = rules.thresholds[c];
                return (
                  <tr key={c} className="border-b last:border-0">
                    <td className="py-1.5">{CATEGORY_LABEL[c]}</td>
                    <td className="num py-1.5 text-right">≤ {t.immediateMonths}</td>
                    <td className="num py-1.5 text-right">≤ {t.mediumTermMonths}</td>
                    <td className="num py-1.5 text-right">≤ {t.longTermMonths}</td>
                    <td className="num py-1.5 text-right">
                      {t.baseLeadMonths} (+{t.criticalExtraLeadMonths} if critical)
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground">Suggested start = EOS date minus the lead time. Recommended completion = EOS date minus the completion buffer, or the recorded target date if that is earlier.</p>
        </section>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Score points</h3>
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
            Priority: Critical ≥ {rules.cutoffs.critical}, High ≥ {rules.cutoffs.high}, Medium ≥ {rules.cutoffs.medium}, otherwise Low. Completed follow-ups are always Low. When no decision is recorded the engine
            never assumes an upgrade: it asks for a decision.
          </p>
        </section>
      </DialogContent>
    </Dialog>
  );
}

function RecommendationRow({ row, rules, from }: { row: RecordRow; rules: RulesData | undefined; from: string }) {
  const [open, setOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const startPassed = row.suggestedStartDate && row.suggestedStartDate < today && row.displayStatus !== 'COMPLETED' && row.phase !== 'REACHED';
  const subject = row.category === 'OS' ? row.osNormalized : row.category === 'DB' ? row.dbName : [row.hardwareVendor, row.hardwareModel].filter(Boolean).join(' ');
  const name = row.assetName ?? row.ipAddressNormalized ?? row.ipAddress ?? row.serialNumber ?? `Record #${row.id}`;
  const topReason = row.reasons[0]?.replace(/ \([+-]\d+\)$/, '');
  return (
    <li className="border-b last:border-0">
      <div className="grid gap-x-4 gap-y-2 px-4 py-3 md:grid-cols-[96px_minmax(0,1.2fr)_minmax(0,1.6fr)_150px_32px] md:items-start">
        <div className="flex items-center gap-2 md:block">
          <PriorityBadge priority={row.priority} />
          <div className="num text-[11px] text-muted-foreground md:mt-1">Score {row.score ?? '—'}</div>
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <CategoryTag category={row.category} />
            <Link to={`/records/${row.id}`} state={{ from }} className="truncate font-medium hover:underline">
              {name}
            </Link>
          </div>
          <div className="mt-0.5 truncate text-xs text-muted-foreground">
            {subject || '—'}
            {row.application ? ` · ${row.application}` : ''}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
            <span className={cn('num', row.daysToEos !== null && row.daysToEos < 0 ? 'text-sev-critical' : 'text-muted-foreground')}>
              EOS {formatDate(row.eosDate)} · {formatRelativeDays(row.daysToEos)}
            </span>
            <StatusBadge status={row.displayStatus} />
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-sm font-medium">{row.recommendedAction ? MITIGATION_LABEL[row.recommendedAction] : '—'}</div>
          <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{row.nextStep}</p>
          {topReason && <p className="mt-1 truncate text-xs text-muted-foreground">Main reason: {topReason}</p>}
        </div>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs md:grid-cols-1">
          <div>
            <dt className="text-muted-foreground">Start by</dt>
            <dd className={cn('num font-medium', startPassed && 'text-sev-high')}>{formatDate(row.suggestedStartDate)}{startPassed ? ' · passed' : ''}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Complete by</dt>
            <dd className="num font-medium">{row.recommendedTargetDate ? formatDate(row.recommendedTargetDate) : row.phase === 'REACHED' && row.displayStatus !== 'COMPLETED' ? 'As soon as possible' : '—'}</dd>
          </div>
        </dl>
        <Button variant="ghost" size="icon-sm" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? 'Hide details' : 'Show reasons and risk'} className="justify-self-end">
          <ChevronDown className={cn('transition-transform', open && 'rotate-180')} />
        </Button>
      </div>
      {open && (
        // Same layout as the Patching tab's host details (2026-11-26).
        <div className="grid gap-x-8 gap-y-6 border-t bg-muted/30 px-4 py-5 md:grid-cols-2 md:pl-[128px]">
          <section className="min-w-0">
            <h4 className="mb-2 text-xs font-semibold text-muted-foreground">Why this priority</h4>
            <div className="rounded-md border bg-card text-sm">
              <p className="border-b px-3 py-2 text-xs text-muted-foreground">
                Phase: <PhaseLabel phase={row.phase} />
              </p>
              <table className="w-full">
                <tbody>
                  {row.reasons.map((r, i) => {
                    const m = r.match(/^(.*) \(([+-]\d+)\)$/);
                    return (
                      <tr key={i}>
                        <td className="px-3 py-1.5 align-top">{m ? m[1] : r}</td>
                        <td className="num w-14 px-3 py-1.5 text-right align-top text-muted-foreground">{m?.[2] ?? ''}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t">
                    <td className="px-3 py-2 font-medium">
                      Score <span className="font-normal text-muted-foreground">→</span> <PriorityBadge priority={row.priority} className="ml-1 align-middle" />
                    </td>
                    <td className="num px-3 py-2 text-right font-semibold">{row.score ?? '—'}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
          <section className="min-w-0">
            <h4 className="mb-2 text-xs font-semibold text-muted-foreground">Risk if no action is taken (general, for this category)</h4>
            <ul className="divide-y rounded-md border bg-card text-sm">
              {rules?.generalRisks[row.category].map((g) => (
                <li key={g} className="px-3 py-2 leading-5">
                  {g}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              Facts specific to this asset are on the{' '}
              <Link to={`/records/${row.id}`} state={{ from }} className="underline underline-offset-2">
                record page
              </Link>
              . General risks are not a verified finding about this asset.
            </p>
          </section>
        </div>
      )}
    </li>
  );
}

/** Recommendations: EOS records (default) or Patching hosts (tab added 2026-11-26). */
export function RecommendationsPage({ tab = 'eos' }: { tab?: 'eos' | 'patching' }) {
  return tab === 'patching' ? <PatchingRecommendations /> : <EosRecommendations />;
}

function EosRecommendations() {
  const location = useLocation();
  const [sp, setSp] = useSearchParams();
  const filters = useUrlFilters('recommendations', { sort: 'priority' });
  const [rulesOpen, setRulesOpen] = useState(false);
  const includeCompleted = sp.get('includeCompleted') === 'true';
  const categories = sp.getAll('category').filter((c) => ['OS', 'DB', 'HW'].includes(c));
  const params = {
    ...filters.apiParams,
    category: categories,
    open: includeCompleted ? undefined : 'true',
    page: filters.page,
    pageSize: filters.pageSize,
    sort: filters.sort ?? 'priority',
    dir: filters.dir ?? undefined,
  };
  const list = useQuery({ queryKey: ['recommendations', params], queryFn: () => api.get<Paged<RecordRow>>(`/records${toQuery(params)}`), placeholderData: keepPreviousData });
  const options = useQuery({ queryKey: ['filter-options', 'ALL'], queryFn: () => api.get<FilterOptions>('/records/filter-options'), staleTime: 60_000 });
  const rules = useQuery({ queryKey: ['rules'], queryFn: () => api.get<RulesData>('/settings/recommendation'), staleTime: 60_000 });
  const counts = useQuery({
    queryKey: ['recommendation-counts', { ...filters.apiParams, category: categories }],
    queryFn: () => api.get<{ byPriority: { key: Priority; total: number }[]; kpis: { total: { total: number } } }>(`/dashboard${toQuery({ ...filters.apiParams, category: categories })}`),
    placeholderData: keepPreviousData,
  });
  const from = `${location.pathname}${location.search}`;
  const priorityFilter = filters.multi.priority ?? [];

  const setParam = (key: string, values: string[]) =>
    setSp(
      (prev) => {
        const n = new URLSearchParams(prev);
        n.delete(key);
        values.forEach((v) => n.append(key, v));
        n.delete('page');
        return n;
      },
      { replace: true },
    );

  return (
    <>
      <PageHeader
        title="Recommendations"
        description="What to do next for each open EOS record, when to start, and why — from deterministic, configurable rules."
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
          const n = counts.data?.byPriority.find((x) => x.key === p)?.total ?? 0;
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
                <span className="mt-1 block text-xs text-muted-foreground">open records</span>
              </span>
              <span className="text-2xl font-semibold">{counts.data ? n.toLocaleString('en-US') : '—'}</span>
            </button>
          );
        })}
      </div>

      <div className="rounded-lg border bg-card">
        <div className="space-y-3 border-b p-3">
          <FilterBar
            category={null}
            filters={filters}
            options={options.data}
            optionsLoading={options.isLoading}
            searchPlaceholder="Search name, IP, application"
            total={list.data?.total}
            actions={
              // No export here (removed 2026-11-26): the EOS pages export the same records and columns.
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Switch checked={includeCompleted} onCheckedChange={(v) => setParam('includeCompleted', v ? ['true'] : [])} aria-label="Include completed" />
                Include completed
              </label>
            }
          />
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_FILTER_OPTIONS.map((c) => {
              const on = categories.includes(c.value);
              return (
                <button
                  key={c.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setParam('category', on ? categories.filter((x) => x !== c.value) : [...categories, c.value])}
                  className={cn('rounded-sm border px-2 py-0.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/50', on ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:text-foreground')}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="hidden grid-cols-[96px_minmax(0,1.2fr)_minmax(0,1.6fr)_150px_32px] gap-x-4 border-b bg-muted/60 px-4 py-2 text-xs font-medium text-muted-foreground md:grid">
          <span>Priority</span>
          <span>Asset · EOS · status</span>
          <span>Recommended next action</span>
          <span>Timing</span>
          <span />
        </div>
        {list.error && !list.data && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
        {list.isLoading && (
          <ul>
            {Array.from({ length: 6 }).map((_, i) => (
              <li key={i} className="grid gap-4 border-b px-4 py-4 md:grid-cols-[96px_1.2fr_1.6fr_150px]">
                <Skeleton className="h-5 w-16" />
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </li>
            ))}
          </ul>
        )}
        {list.data && list.data.items.length === 0 && (
          counts.data?.kpis.total.total === 0 && filters.activeCount === 0 && categories.length === 0 ? (
            <NoDataYet what="recommendations" />
          ) : (
          <EmptyState icon={Lightbulb} title="No recommendations match" description={includeCompleted ? 'Adjust the filters to see more records.' : 'No open records match these filters. Turn on “Include completed” or clear filters.'} />
          )
        )}
        {list.data && list.data.items.length > 0 && (
          <ul className={cn('transition-opacity', list.isFetching && 'opacity-70')}>
            {list.data.items.map((r) => (
              <RecommendationRow key={r.id} row={r} rules={rules.data} from={from} />
            ))}
          </ul>
        )}
        {list.data && list.data.total > 0 && <Pagination page={filters.page} pageSize={filters.pageSize} total={list.data.total} onPage={filters.setPage} onPageSize={filters.setPageSize} noun="recommendations" />}
      </div>
      <RulesDialog open={rulesOpen} onOpenChange={setRulesOpen} rules={rules.data} />
    </>
  );
}
