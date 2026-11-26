import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, SearchX, ShieldCheck } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { ReactNode } from 'react';
import { PriorityBadge } from '@/components/common/badges';
import { FilterBar } from '@/components/common/FilterBar';
import { EmptyState, ErrorState, PageHeader } from '@/components/common/states';
import { ChartPanel, Heatmap, monthColumns } from '@/components/dashboard/charts';
import { SeriesBarsH, SeriesColumns, SeriesLegend, seriesTable, type Series, type SeriesRow } from '@/components/dashboard/seriesCharts';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api, toQuery } from '@/lib/api';
import { useUrlFilters } from '@/lib/filters';
import { formatDate, formatRelativeDays, PRIORITY_LABEL, type Priority } from '@/lib/format';
import { PATCHING_ACTION_STATUS_LABEL, PATCHING_FILTER_KEYS, PATCHING_FILTERS, PATCHING_PRIMARY, SLA_STATUS_HINT, SLA_STATUS_LABEL, type PatchingActionStatus, type SlaStatus } from '@/lib/patching';
import type { FilterOptions } from '@/lib/types';
import { cn } from '@/lib/utils';

type Split = { key: string; label: string; open: number; resolved: number; total: number };
interface ListItem { id: number; pluginName: string | null; ipAddress: string | null; appName: string | null; slaDue: string | null; days: number; priority: Priority }
interface PatchingDashboardData {
  asOf: string;
  kpis: Record<'total' | 'hosts' | 'open' | 'resolved' | 'slaPassed' | 'dueSoon' | 'overdue' | 'immediate' | 'critical' | 'notStarted' | 'done' | 'closedNotDone' | 'doneNotClosed', number>;
  sla: Record<SlaStatus, number>;
  actionStatus: Record<string, number>;
  priority: Record<string, number>;
  slaByMonth: { month: string; count: number }[];
  /** Open findings per SLA due month (the 6 months of the team's patching report) and priority. */
  slaByMonthPriority: ({ month: string } & Partial<Record<Priority, number>>)[];
  firstSeenByMonth: { month: string; open: number; resolved: number }[];
  pastSla: ListItem[];
  nextSla: ListItem[];
  byTindakLanjut: Split[];
  byDepartment: Split[];
  byVulnStatus: Split[];
  byPriorityCisa: Split[];
  byApplication: Split[];
  byPlugin: Split[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthLabel = (ym: string, withYear: boolean) => MONTHS[Number(ym.slice(5)) - 1] + (withYear ? ' ' + ym.slice(0, 4) : '');

/** Colours of the status tokens (index.css), as hex for the SVG charts. */
const SLA_ROWS: { key: SlaStatus; color: string }[] = [
  { key: 'PASSED', color: '#b42318' },
  { key: 'WITHIN_30', color: '#c2410c' },
  { key: 'LATER', color: '#2f6f62' },
  { key: 'NO_DATE', color: '#9aa5b4' },
  { key: 'RESOLVED', color: '#1d7a4b' },
];
const ACTION_ROWS: { key: PatchingActionStatus; color: string }[] = [
  { key: 'OVERDUE', color: '#b42318' },
  { key: 'NOT_STARTED', color: '#55657a' },
  { key: 'IN_PROGRESS', color: '#1d5fa8' },
  { key: 'AWAITING_VERIFICATION', color: '#96680a' },
  { key: 'UNMAPPED', color: '#7b5a93' },
  { key: 'COMPLETED', color: '#1d7a4b' },
];
const PRIORITY_ROWS: { key: Priority; color: string }[] = [
  { key: 'CRITICAL', color: '#b42318' },
  { key: 'HIGH', color: '#c2410c' },
  { key: 'MEDIUM', color: '#a16207' },
  { key: 'LOW', color: '#2f6f62' },
];
/** SLA statuses of a finding that is not resolved. */
const OPEN_SLA: SlaStatus[] = ['PASSED', 'WITHIN_30', 'LATER', 'NO_DATE'];
const NOT_COMPLETED: PatchingActionStatus[] = ['NOT_STARTED', 'IN_PROGRESS', 'OVERDUE', 'UNMAPPED'];

const COUNT: Series[] = [{ key: 'count', label: 'Findings', color: '#2f5d9e' }];
const OPEN_RESOLVED: Series[] = [
  { key: 'open', label: 'Open', color: '#2f5d9e' },
  { key: 'resolved', label: 'Resolved', color: '#b8c4d4' },
];

const splitRows = (rows: Split[]): SeriesRow[] => rows.map((r) => ({ key: r.key, label: r.label, values: { open: r.open, resolved: r.resolved } }));

/**
 * A key figure. Patching has no OS / DB / HW split, so the whole tile opens the same findings on the
 * Patching page (2026-11-26), like a Mitigation progress card on the EOS dashboard with one category.
 */
function Tile({ label, value, sub, tone, to }: { label: string; value: number; sub: string; tone?: 'critical' | 'warning' | 'good'; to: string }) {
  return (
    <Link
      to={to}
      title={`${sub}. Select to open them on the Patching page.`}
      className="group flex flex-col rounded-lg border bg-card px-4 py-3 outline-none transition-colors hover:border-primary/30 hover:bg-accent/30 focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {tone && <span className={cn('size-1.5 rounded-full', tone === 'critical' ? 'bg-sev-critical' : tone === 'warning' ? 'bg-sev-medium' : 'bg-st-completed')} aria-hidden />}
        {label}
        <ArrowRight className="ml-auto size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-60" aria-hidden />
      </div>
      <div className="num mt-1 text-[28px] font-semibold leading-none tracking-[-0.01em] text-foreground">{value.toLocaleString('en-US')}</div>
      <div className="mt-1 text-xs text-muted-foreground">{sub}</div>
    </Link>
  );
}

export function PatchingDashboardPage() {
  const navigate = useNavigate();
  const [, setSp] = useSearchParams();
  const filters = useUrlFilters('patching-dashboard', {}, PATCHING_FILTER_KEYS);
  const params = filters.apiParams;

  const dash = useQuery({ queryKey: ['patching-dashboard', params], queryFn: () => api.get<PatchingDashboardData>(`/dashboard/patching${toQuery(params)}`), placeholderData: keepPreviousData });
  const options = useQuery({ queryKey: ['patching-filter-options'], queryFn: () => api.get<FilterOptions>('/patching/filter-options'), staleTime: 60_000 });

  /** Open the Patching page with the dashboard filters plus the selected dimension. */
  const open = (extra: Record<string, string | string[]>) => navigate(`/monitoring/patching${toQuery({ ...params, ...extra })}`);
  const pageLink = (extra: Record<string, string | string[]> = {}) => `/monitoring/patching${toQuery({ ...params, ...extra })}`;

  const d = dash.data;
  const noData = !!d && d.kpis.total === 0;
  const unfiltered = filters.activeCount === 0;
  const k = d?.kpis;
  const pct = (v: number) => (k && k.total ? Math.round((v / k.total) * 100) : 0);
  const thisMonth = d?.asOf.slice(0, 7);
  const valueRows = <T extends string>(rows: { key: T; color: string }[], counts: Record<string, number>, label: (k: T) => string): SeriesRow[] =>
    rows.map((r) => ({ key: r.key, label: label(r.key), color: r.color, values: { count: counts[r.key] ?? 0 } }));

  return (
    <>
      <PageHeader
        eyebrow="Overview · Vulnerability assessment"
        title="Patching overview"
        description={`Vulnerability findings and their SLA (First Seen + sla_cisa days). Resolved = Status Done and vuln_status CLOSED.${d ? ` Figures as of ${formatDate(d.asOf)}.` : ''}`}
      />

      {!(noData && unfiltered) && (
        <div className="mb-5">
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
          />
        </div>
      )}

      {dash.error && !d && <ErrorState error={dash.error} onRetry={() => dash.refetch()} />}
      {!d && !dash.error && (
        <div className="space-y-4">
          <div className="grid gap-3 xl:grid-cols-4">
            <Skeleton className="h-52 xl:row-span-2" />
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <div className="grid gap-4 xl:grid-cols-3">
            <Skeleton className="h-72" />
            <Skeleton className="h-72" />
            <Skeleton className="h-72" />
          </div>
        </div>
      )}

      {noData && (
        <div className="rounded-lg border bg-card">
          {unfiltered ? (
            <EmptyState
              icon={ShieldCheck}
              title="No patching findings yet"
              description="Import the patching sheet on the Patching page to see this overview."
              action={
                <Button variant="outline" asChild>
                  <Link to="/monitoring/patching">Open Patching</Link>
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={SearchX}
              title="No findings match these filters"
              description="Adjust or clear the filters to see the overview."
              action={
                <Button variant="outline" onClick={() => setSp(new URLSearchParams(), { replace: true })}>
                  Show all findings
                </Button>
              }
            />
          )}
        </div>
      )}

      {d && k && !noData && (
        <div className={cn('space-y-4 transition-opacity', dash.isFetching && 'opacity-70')}>
          {/* Key figures */}
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.25fr_1fr_1fr_1fr] xl:grid-rows-2" aria-label="Key figures">
            <div className="flex flex-col rounded-lg border bg-card px-5 py-4 sm:col-span-2 xl:col-span-1 xl:row-span-2">
              <div className="text-xs text-muted-foreground">Patching findings</div>
              <div className="num mt-1 text-5xl font-semibold leading-none tracking-[-0.02em]">{k.total.toLocaleString('en-US')}</div>
              <div className="mt-1 text-xs text-muted-foreground">on {k.hosts.toLocaleString('en-US')} hosts</div>
              <div className="mt-auto pt-5">
                <div className="flex h-2 w-full gap-[2px]" role="img" aria-label={`Open: ${k.open}, Resolved: ${k.resolved}`}>
                  {k.open > 0 && <span className="h-full rounded-full" style={{ width: `${pct(k.open)}%`, background: OPEN_RESOLVED[0].color }} />}
                  {k.resolved > 0 && <span className="h-full rounded-full" style={{ width: `${100 - pct(k.open)}%`, background: OPEN_RESOLVED[1].color }} />}
                </div>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {[
                    { label: 'Open', value: k.open, color: OPEN_RESOLVED[0].color, to: pageLink({ slaStatus: OPEN_SLA }) },
                    { label: 'Resolved', value: k.resolved, color: OPEN_RESOLVED[1].color, to: pageLink({ slaStatus: 'RESOLVED' }) },
                  ].map((x) => (
                    <li key={x.label}>
                      <Link to={x.to} className="flex items-center gap-2 rounded-sm hover:underline">
                        <span className="size-2.5 rounded-[3px]" style={{ background: x.color }} />
                        <span className="flex-1 text-muted-foreground">{x.label}</span>
                        <span className="num font-medium">{x.value.toLocaleString('en-US')}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <Tile to={pageLink({ tab: 'slaPassed' })} label="SLA passed" value={k.slaPassed} sub="SLA due date has passed, not resolved" tone="critical" />
            <Tile to={pageLink({ tab: 'dueSoon' })} label="SLA due within 30 days" value={k.dueSoon} sub="SLA falls due in the next 30 days" tone="warning" />
            <Tile to={pageLink({ priority: ['CRITICAL', 'HIGH'] })} label="Need immediate attention" value={k.immediate} sub="Critical or High priority, not resolved" tone="critical" />
            <Tile to={pageLink({ tab: 'overdue' })} label="Overdue follow-ups" value={k.overdue} sub="Timeline passed, Status not Done" tone="critical" />
            <Tile to={pageLink({ tab: 'notStarted' })} label="Not started" value={k.notStarted} sub="No Status yet, Timeline not passed" />
            <Tile to={pageLink({ tab: 'completed' })} label="Resolved" value={k.resolved} sub="Status Done and vuln_status CLOSED" tone="good" />
          </section>

          {k.doneNotClosed > 0 && (
            <Notice count={k.doneNotClosed} onShow={() => open({ actionStatus: 'AWAITING_VERIFICATION' })}>
              Status Done but vuln_status not CLOSED (Awaiting verification). They still count against the SLA: the fix may not have worked, or the host needs a rescan.
            </Notice>
          )}
          {k.closedNotDone > 0 && (
            <Notice count={k.closedNotDone} onShow={() => open({ vulnStatus: 'CLOSED', actionStatus: NOT_COMPLETED })}>
              vuln_status CLOSED but Status not Done. They still count against the SLA until their Status is updated.
            </Notice>
          )}

          {/* Status breakdowns */}
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartPanel title="SLA status" subtitle="Every finding has one SLA status. Select a bar to open those findings." table={seriesTable(valueRows(SLA_ROWS, d.sla, (s) => SLA_STATUS_LABEL[s]), 'SLA status', COUNT)}>
              <SeriesBarsH rows={valueRows(SLA_ROWS, d.sla, (s) => SLA_STATUS_LABEL[s]).map((r) => ({ ...r, tooltipLabel: `${r.label}: ${SLA_STATUS_HINT[r.key as SlaStatus]}` }))} series={COUNT} labelWidth={124} onSelect={(r) => open({ slaStatus: r.key })} />
            </ChartPanel>
            <ChartPanel title="Action status" subtitle="Completed = Done and CLOSED; Done alone = Awaiting verification. Select a bar to open those findings." table={seriesTable(valueRows(ACTION_ROWS, d.actionStatus, (s) => PATCHING_ACTION_STATUS_LABEL[s]), 'Action status', COUNT)}>
              <SeriesBarsH rows={valueRows(ACTION_ROWS, d.actionStatus, (s) => PATCHING_ACTION_STATUS_LABEL[s])} series={COUNT} labelWidth={124} onSelect={(r) => open({ actionStatus: r.key })} />
            </ChartPanel>
          </div>

          {/* SLA due per month and priority over the team's 6-month report */}
          <div className="grid gap-4 xl:grid-cols-3">
            <ChartPanel
              className="xl:col-span-2"
              title={`SLA due per month, next ${d.slaByMonthPriority.length} months`}
              subtitle="Open findings whose SLA falls due in each month of the 6-month report, per priority. Darker cells hold more findings. Select a cell to open them."
              table={{
                columns: ['Month', ...PRIORITY_ROWS.map((p) => PRIORITY_LABEL[p.key]), 'Total'],
                rows: d.slaByMonthPriority.map((m) => [monthLabel(m.month, true), ...PRIORITY_ROWS.map((p) => m[p.key] ?? 0), PRIORITY_ROWS.reduce((sum, p) => sum + (m[p.key] ?? 0), 0)]),
              }}
            >
              <div className="pt-1">
                <Heatmap
                  rows={PRIORITY_ROWS.map((p) => ({ key: p.key, label: PRIORITY_LABEL[p.key], color: p.color }))}
                  columns={monthColumns(d.slaByMonthPriority.map((m) => m.month), thisMonth)}
                  value={(p, m) => d.slaByMonthPriority.find((x) => x.month === m)?.[p as Priority] ?? 0}
                  describe={(r, col, v) => `${r.label} priority, SLA due in ${monthLabel(col.key, true)}: ${v.toLocaleString('en-US')} open finding${v === 1 ? '' : 's'}`}
                  onSelect={(p, m) => open({ slaDueMonth: m, priority: p, slaStatus: OPEN_SLA })}
                />
              </div>
            </ChartPanel>
            <ChartPanel title="Priority" subtitle="Priority (app) of open findings (not yet resolved)." table={seriesTable(valueRows(PRIORITY_ROWS, d.priority, (p) => PRIORITY_LABEL[p]), 'Priority', COUNT)}>
              <SeriesBarsH rows={valueRows(PRIORITY_ROWS, d.priority, (p) => PRIORITY_LABEL[p])} series={COUNT} labelWidth={70} onSelect={(r) => open({ priority: r.key, slaStatus: OPEN_SLA })} />
            </ChartPanel>
          </div>

          {/* SLA due over the 6-month report, beside the findings past and nearest to it */}
          <ChartPanel
            title={`SLA due, next ${d.slaByMonth.length} months`}
            subtitle="Open findings whose SLA falls due in each month, the findings longest past their SLA, and the next to fall due."
            table={{ columns: ['Month', 'Open findings'], rows: d.slaByMonth.map((m) => [monthLabel(m.month, true), m.count]) }}
          >
            <div className="grid gap-x-6 gap-y-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <SeriesColumns rows={d.slaByMonth.map((m) => ({ key: m.month, label: monthLabel(m.month, false), tooltipLabel: monthLabel(m.month, true), values: { count: m.count } }))} series={COUNT} highlightKey={thisMonth} />
              <div className="px-2">
                <FindingList title="Longest past SLA" items={d.pastSla} empty="No open finding is past its SLA." more={k.slaPassed > d.pastSla.length ? { count: k.slaPassed, to: pageLink({ tab: 'slaPassed', sort: 'slaDue', dir: 'asc' }) } : undefined} />
              </div>
              <div className="px-2">
                <FindingList title="Next SLA due" items={d.nextSla} empty="No open finding has an SLA due date ahead." />
              </div>
            </div>
          </ChartPanel>

          <div className="grid gap-4 xl:grid-cols-3">
            <ChartPanel
              className="xl:col-span-2"
              title="New findings per month"
              subtitle="Findings by First Seen month over the last 12 months, open and resolved."
              legend={<SeriesLegend series={OPEN_RESOLVED} />}
              table={seriesTable(d.firstSeenByMonth.map((m) => ({ key: m.month, label: monthLabel(m.month, true), values: { open: m.open, resolved: m.resolved } })), 'Month', OPEN_RESOLVED)}
            >
              <SeriesColumns
                rows={d.firstSeenByMonth.map((m) => ({ key: m.month, label: monthLabel(m.month, false), tooltipLabel: monthLabel(m.month, true), values: { open: m.open, resolved: m.resolved } }))}
                series={OPEN_RESOLVED}
                height={240}
                highlightKey={thisMonth}
              />
            </ChartPanel>
            <SplitPanel title="Tindak Lanjut" subtitle="Follow-up decided for each finding." first="Tindak Lanjut" rows={d.byTindakLanjut} labelWidth={96} onSelect={(r) => open({ tindakLanjut: r.key })} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            <SplitPanel title="Department" subtitle="Department responsible for each finding." first="Department" rows={d.byDepartment} labelWidth={96} onSelect={(r) => open({ department: r.key })} noun="departments" />
            <SplitPanel title="vuln_status" subtitle="Scanner status as written in the sheet." first="vuln_status" rows={d.byVulnStatus} labelWidth={96} onSelect={(r) => open({ vulnStatus: r.key })} />
            <SplitPanel title="priority_cisa" subtitle="CISA priority as written in the sheet." first="priority_cisa" rows={d.byPriorityCisa} labelWidth={120} onSelect={(r) => open({ priorityCisa: r.key })} />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <SplitPanel title="Top applications" subtitle="The ten applications with the most open findings." first="Application" rows={d.byApplication} labelWidth={150} onSelect={(r) => open({ appName: r.key })} noun="applications" />
            <SplitPanel title="Top vulnerabilities" subtitle="The ten vulnerabilities (pluginName) with the most open findings." first="pluginName" rows={d.byPlugin} labelWidth={210} onSelect={(r) => r.key !== '__EMPTY__' && open({ q: r.key })} noun="vulnerabilities" />
          </div>
        </div>
      )}
    </>
  );
}

/** A finding that is only half resolved (Done or CLOSED, not both): listed so it gets checked. */
function Notice({ count, onShow, children }: { count: number; onShow: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-sev-medium/30 bg-sev-medium-soft px-4 py-2.5 text-sm" role="status">
      <AlertTriangle className="size-4 shrink-0 text-sev-medium" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="num font-semibold">{count.toLocaleString('en-US')}</span> finding{count === 1 ? '' : 's'}: {children}
      </span>
      <Button size="xs" variant="outline" onClick={onShow}>
        Show them
        <ArrowRight />
      </Button>
    </div>
  );
}

/** Open vs Resolved per value; the tail folded into "Other" is stated in words so it does not distort the scale. */
function SplitPanel({ title, subtitle, first, rows, labelWidth, onSelect, noun }: { title: string; subtitle: string; first: string; rows: Split[]; labelWidth: number; onSelect: (r: SeriesRow) => void; noun?: string }) {
  const other = rows.find((r) => r.key === '__OTHER__');
  const shown = rows.filter((r) => r.key !== '__OTHER__');
  return (
    <ChartPanel title={title} subtitle={subtitle} legend={<SeriesLegend series={OPEN_RESOLVED} />} table={seriesTable(splitRows(rows), first, OPEN_RESOLVED)}>
      {shown.length ? <SeriesBarsH rows={splitRows(shown)} series={OPEN_RESOLVED} labelWidth={labelWidth} onSelect={onSelect} /> : <p className="px-3 text-xs text-muted-foreground">No findings.</p>}
      {other && (
        <p className="px-3 pt-1 text-xs text-muted-foreground">
          {other.label.match(/\((\d+)\)/)?.[1] ?? 'Other'} other {noun ?? 'values'} account for <span className="num font-medium text-foreground">{other.total.toLocaleString('en-US')}</span> findings (listed in the table view).
        </p>
      )}
    </ChartPanel>
  );
}

function FindingList({ title, items, empty, more }: { title: string; items: ListItem[]; empty: string; more?: { count: number; to: string } }) {
  return (
    <div>
      <h3 className="mb-1.5 text-xs font-semibold text-muted-foreground">{title}</h3>
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y text-sm">
          {items.map((it) => (
            <li key={it.id}>
              <Link to={`/monitoring/patching/${it.id}`} className="flex items-center gap-2 py-1.5 hover:bg-accent/40">
                <span className="min-w-0 flex-1">
                  <span className="block truncate" title={it.pluginName ?? undefined}>
                    {it.pluginName ?? it.ipAddress ?? `Finding #${it.id}`}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{[it.ipAddress, it.appName].filter(Boolean).join(' · ') || '—'}</span>
                </span>
                <PriorityBadge priority={it.priority} />
                <span className="num w-[86px] shrink-0 text-right text-xs text-muted-foreground" title={formatRelativeDays(it.days)}>
                  {formatDate(it.slaDue)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {more && (
        <Link to={more.to} className="mt-1.5 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline">
          All {more.count.toLocaleString('en-US')} past SLA
          <ArrowRight className="size-3" />
        </Link>
      )}
    </div>
  );
}
