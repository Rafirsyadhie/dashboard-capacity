import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ArrowRight, SearchX, ShieldCheck } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { PriorityBadge } from '@/components/common/badges';
import { FilterBar } from '@/components/common/FilterBar';
import { EmptyState, ErrorState, PageHeader } from '@/components/common/states';
import { ChartPanel, GroupSwitch, Heatmap, monthColumns } from '@/components/dashboard/charts';
import { SeriesBarsH, SeriesColumns, SeriesLegend, seriesTable } from '@/components/dashboard/seriesCharts';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api, toQuery } from '@/lib/api';
import { useUrlFilters } from '@/lib/filters';
import { formatDate, formatRelativeDays, PRIORITY_LABEL, STATUS_GROUP_LABEL, STATUS_GROUPS } from '@/lib/format';
import { PATCHING_ACTION_STATUS_LABEL, PATCHING_FILTER_KEYS, PATCHING_FILTERS, PATCHING_PRIMARY, SLA_STATUS_HINT, SLA_STATUS_LABEL } from '@/lib/patching';
import { cn } from '@/lib/utils';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthLabel = (ym, withYear) => MONTHS[Number(ym.slice(5)) - 1] + (withYear ? ' ' + ym.slice(0, 4) : '');

/** Bar colours (the --sev-*-fill and status tokens in index.css), as hex for the SVG charts. */
const SLA_ROWS = [
  { key: 'PASSED', color: '#9f1239' },
  { key: 'WITHIN_30', color: '#ea580c' },
  { key: 'LATER', color: '#2f6f62' },
  { key: 'NO_DATE', color: '#9aa5b4' },
  { key: 'RESOLVED', color: '#1d7a4b' },
];
const ACTION_ROWS = [
  { key: 'SLA_OVERDUE', color: '#9f1239' },
  { key: 'OVERDUE', color: '#ea580c' },
  { key: 'NOT_STARTED', color: '#55657a' },
  { key: 'IN_PROGRESS', color: '#1d5fa8' },
  { key: 'UNMAPPED', color: '#7b5a93' },
  { key: 'COMPLETED', color: '#1d7a4b' },
];
const PRIORITY_ROWS = [
  { key: 'CRITICAL', color: '#9f1239' },
  { key: 'HIGH', color: '#ea580c' },
  { key: 'MEDIUM', color: '#ca8a04' },
  { key: 'LOW', color: '#2f6f62' },
];
/** SLA statuses of a finding that is not completed. */
const OPEN_SLA = ['PASSED', 'WITHIN_30', 'LATER', 'NO_DATE'];
/** Tooltips of the heatmap buttons. */
const PATCHING_GROUP_HINT = {
  ALL: 'Every finding, whatever its Status',
  NOT_STARTED: 'Status Not Started, blank or not in the list',
  IN_PROGRESS: 'Status counts as In progress',
  COMPLETED: 'Status Done; completed findings are always Low priority',
};

const COUNT = [{ key: 'count', label: 'Findings', color: '#2f5d9e' }];
const OPEN_RESOLVED = [
  { key: 'open', label: 'Open', color: '#2f5d9e' },
  { key: 'resolved', label: 'Completed', color: '#b8c4d4' },
];

const splitRows = (rows) => rows.map((r) => ({ key: r.key, label: r.label, values: { open: r.open, resolved: r.resolved } }));

/**
 * A key figure. Patching has no OS / DB / HW split, so the whole tile opens the same findings on the
 * Patching page (2026-11-26), like a Follow-up progress card on the EOS dashboard with one category.
 */
function Tile({ label, value, sub, tone, to }) {
  return (
    <Link
      to={to}
      title={`${sub}. Select to open them on the Patching page.`}
      className="group flex flex-col rounded-lg border bg-card px-4 py-3 outline-none transition-colors hover:border-primary/30 hover:bg-accent/30 focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {tone && <span className={cn('size-1.5 rounded-full', tone === 'critical' ? 'bg-sev-critical-fill' : tone === 'warning' ? 'bg-sev-medium-fill' : 'bg-st-completed')} aria-hidden />}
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

  const dash = useQuery({ queryKey: ['patching-dashboard', params], queryFn: () => api.get(`/dashboard/patching${toQuery(params)}`), placeholderData: keepPreviousData });
  const options = useQuery({ queryKey: ['patching-filter-options', params], queryFn: () => api.get(`/patching/filter-options${toQuery(params)}`), staleTime: 60_000, placeholderData: keepPreviousData });

  /** Open the Patching page with the dashboard filters plus the selected dimension. */
  const open = (extra) => navigate(`/monitoring/patching${toQuery({ ...params, ...extra })}`);
  const pageLink = (extra = {}) => `/monitoring/patching${toQuery({ ...params, ...extra })}`;
  /** Button above the SLA due heatmap: ALL or a status group (2026-12-10). */
  const [heatGroup, setHeatGroup] = useState('ALL');

  const d = dash.data;
  const noData = !!d && d.kpis.total === 0;
  const unfiltered = filters.activeCount === 0;
  const k = d?.kpis;
  const pct = (v) => (k && k.total ? Math.round((v / k.total) * 100) : 0);
  const thisMonth = d?.asOf.slice(0, 7);
  const heatRows = d?.slaHeatmap[heatGroup] ?? [];
  const heatTotal = (rows) => rows.reduce((sum, m) => sum + PRIORITY_ROWS.reduce((s, p) => s + (m[p.key] ?? 0), 0), 0);
  const valueRows = (rows, counts, label) =>
    rows.map((r) => ({ key: r.key, label: label(r.key), color: r.color, values: { count: counts[r.key] ?? 0 } }));

  return (
    <>
      <PageHeader
        title="Patching Dashboard"
        description="Vulnerability findings across all hosts and their SLA status."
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
            searchPlaceholder="Search IP Address, App Name, Plugin Name, PIC, Remark…"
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
                <div className="flex h-2 w-full gap-[2px]" role="img" aria-label={`Open: ${k.open}, Completed: ${k.resolved}`}>
                  {k.open > 0 && <span className="h-full rounded-full" style={{ width: `${pct(k.open)}%`, background: OPEN_RESOLVED[0].color }} />}
                  {k.resolved > 0 && <span className="h-full rounded-full" style={{ width: `${100 - pct(k.open)}%`, background: OPEN_RESOLVED[1].color }} />}
                </div>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {[
                    { label: 'Open', value: k.open, color: OPEN_RESOLVED[0].color, to: pageLink({ slaStatus: OPEN_SLA }) },
                    { label: 'Completed', value: k.resolved, color: OPEN_RESOLVED[1].color, to: pageLink({ slaStatus: 'RESOLVED' }) },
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
            <Tile to={pageLink({ tab: 'slaPassed' })} label="SLA overdue" value={k.slaPassed} sub="SLA due date is overdue, not completed" tone="critical" />
            <Tile to={pageLink({ tab: 'dueSoon' })} label="SLA due within 30 days" value={k.dueSoon} sub="SLA falls due in the next 30 days" tone="warning" />
            <Tile to={pageLink({ priority: ['CRITICAL', 'HIGH'] })} label="Need immediate attention" value={k.immediate} sub="Critical or High priority, not completed" tone="critical" />
            <Tile to={pageLink({ tab: 'overdue' })} label="Target date missed" value={k.overdue} sub="Target completion date overdue, Status not Done" tone="critical" />
            <Tile to={pageLink({ tab: 'notStarted' })} label="Not started" value={k.notStarted} sub="No Status yet, target date not overdue yet" />
            <Tile to={pageLink({ tab: 'completed' })} label="Completed" value={k.resolved} sub="Status Done" tone="good" />
          </section>

          {/* Status breakdowns */}
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartPanel title="SLA status" subtitle="Every finding has one SLA status. Select a bar to open those findings." table={seriesTable(valueRows(SLA_ROWS, d.sla, (s) => SLA_STATUS_LABEL[s]), 'SLA status', COUNT)}>
              <SeriesBarsH rows={valueRows(SLA_ROWS, d.sla, (s) => SLA_STATUS_LABEL[s]).map((r) => ({ ...r, tooltipLabel: `${r.label}: ${SLA_STATUS_HINT[r.key]}` }))} series={COUNT} labelWidth={124} onSelect={(r) => open({ slaStatus: r.key })} />
            </ChartPanel>
            <ChartPanel title="Action status" subtitle="Completed = Status Done. Select a bar to open those findings." table={seriesTable(valueRows(ACTION_ROWS, d.actionStatus, (s) => PATCHING_ACTION_STATUS_LABEL[s]), 'Action status', COUNT)}>
              <SeriesBarsH rows={valueRows(ACTION_ROWS, d.actionStatus, (s) => PATCHING_ACTION_STATUS_LABEL[s])} series={COUNT} labelWidth={124} onSelect={(r) => open({ actionStatus: r.key })} />
            </ChartPanel>
          </div>

          {/* SLA due per month and priority over the team's 6-month report */}
          <div className="grid gap-4 xl:grid-cols-3">
            <ChartPanel
              className="xl:col-span-2"
              title={`SLA due per month, next ${heatRows.length} months`}
              subtitle="Findings whose SLA falls due in each month, per priority; darker cells hold more findings."
              table={{
                columns: ['Month', ...PRIORITY_ROWS.map((p) => PRIORITY_LABEL[p.key]), 'Total'],
                rows: heatRows.map((m) => [monthLabel(m.month, true), ...PRIORITY_ROWS.map((p) => m[p.key] ?? 0), PRIORITY_ROWS.reduce((sum, p) => sum + (m[p.key] ?? 0), 0)]),
              }}
            >
              <div className="px-2 pt-1">
                <GroupSwitch
                  label="Findings shown in the heatmap"
                  value={heatGroup}
                  onChange={setHeatGroup}
                  options={['ALL', ...STATUS_GROUPS].map((g) => ({ key: g, label: g === 'ALL' ? 'All' : STATUS_GROUP_LABEL[g], hint: PATCHING_GROUP_HINT[g], count: heatTotal(d.slaHeatmap[g]) }))}
                />
              </div>
              <div className="pt-1">
                <Heatmap
                  rows={PRIORITY_ROWS.map((p) => ({ key: p.key, label: PRIORITY_LABEL[p.key], color: p.color }))}
                  columns={monthColumns(heatRows.map((m) => m.month), thisMonth)}
                  value={(p, m) => heatRows.find((x) => x.month === m)?.[p] ?? 0}
                  describe={(r, col, v) => `${r.label} priority, SLA due in ${monthLabel(col.key, true)}${heatGroup === 'ALL' ? '' : `, ${STATUS_GROUP_LABEL[heatGroup].toLowerCase()}`}: ${v.toLocaleString('en-US')} finding${v === 1 ? '' : 's'}`}
                  onSelect={(p, m) => open({ slaDueMonth: m, priority: p, ...(heatGroup === 'ALL' ? {} : { statusGroup: heatGroup }) })}
                />
              </div>
            </ChartPanel>
            <ChartPanel title="Priority" subtitle="Priority (app) of open findings (not yet completed)." table={seriesTable(valueRows(PRIORITY_ROWS, d.priority, (p) => PRIORITY_LABEL[p]), 'Priority', COUNT)}>
              <SeriesBarsH rows={valueRows(PRIORITY_ROWS, d.priority, (p) => PRIORITY_LABEL[p])} series={COUNT} labelWidth={70} onSelect={(r) => open({ priority: r.key, slaStatus: OPEN_SLA })} />
            </ChartPanel>
          </div>

          {/* SLA due over the 6-month report, beside the most overdue findings and the next due */}
          <ChartPanel
            title={`SLA due, next ${d.slaByMonth.length} months`}
            subtitle="Open findings whose SLA falls due in each month, the findings with the longest SLA overdue, and the next to fall due."
            table={{ columns: ['Month', 'Open findings'], rows: d.slaByMonth.map((m) => [monthLabel(m.month, true), m.count]) }}
          >
            <div className="grid gap-x-6 gap-y-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <SeriesColumns rows={d.slaByMonth.map((m) => ({ key: m.month, label: monthLabel(m.month, false), tooltipLabel: monthLabel(m.month, true), values: { count: m.count } }))} series={COUNT} highlightKey={thisMonth} />
              <div className="px-2">
                <FindingList title="Longest SLA overdue" items={d.pastSla} empty="No open finding has its SLA overdue." more={k.slaPassed > d.pastSla.length ? { count: k.slaPassed, to: pageLink({ tab: 'slaPassed', sort: 'slaDue', dir: 'asc' }) } : undefined} />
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
              subtitle="Findings by First Seen month over the last 12 months, open and completed."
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
            <SplitPanel title="Vuln Status" subtitle="Scanner status as written in the sheet." first="Vuln Status" rows={d.byVulnStatus} labelWidth={96} onSelect={(r) => open({ vulnStatus: r.key })} />
            <SplitPanel title="Priority CISO" subtitle="CISO priority as written in the sheet." first="Priority CISO" rows={d.byPriorityCiso} labelWidth={120} onSelect={(r) => open({ priorityCiso: r.key })} />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <SplitPanel title="Top applications" subtitle="Eight applications with the most open findings." first="Application" rows={d.byApplication} labelWidth={150} onSelect={(r) => open({ appName: r.key })} />
            <SplitPanel title="Top vulnerabilities" subtitle="Eight vulnerabilities (Plugin Name) with the most open findings." first="Plugin Name" rows={d.byPlugin} labelWidth={210} onSelect={(r) => r.key !== '__EMPTY__' && open({ q: r.key })} />
          </div>
        </div>
      )}
    </>
  );
}

/** Open vs Completed per value; the tail folded into "Other" is stated in words so it does not distort the scale. */
function SplitPanel({ title, subtitle, first, rows, labelWidth, onSelect, noun }) {
  const other = rows.find((r) => r.key === '__OTHER__');
  const shown = rows.filter((r) => r.key !== '__OTHER__');
  return (
    <ChartPanel title={title} subtitle={subtitle} legend={<SeriesLegend series={OPEN_RESOLVED} />} table={seriesTable(splitRows(rows), first, OPEN_RESOLVED)}>
      {shown.length ? <SeriesBarsH rows={splitRows(shown)} series={OPEN_RESOLVED} labelWidth={labelWidth} onSelect={onSelect} /> : <p className="px-3 text-xs text-muted-foreground">No findings.</p>}
      {other && noun && (
        <p className="px-3 pt-1 text-xs text-muted-foreground">
          {other.label.match(/\((\d+)\)/)?.[1] ?? 'Other'} other {noun} account for <span className="num font-medium text-foreground">{other.total.toLocaleString('en-US')}</span> findings (listed in the table view).
        </p>
      )}
    </ChartPanel>
  );
}

function FindingList({ title, items, empty, more }) {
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
          All {more.count.toLocaleString('en-US')} SLA overdue
          <ArrowRight className="size-3" />
        </Link>
      )}
    </div>
  );
}
