import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ArrowRight, SearchX } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { CategoryTag, PriorityBadge } from '@/components/common/badges';
import { FilterBar } from '@/components/common/FilterBar';
import { EmptyState, ErrorState, NoDataYet, PageHeader } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { CAT_COLOR, CAT_NAME, CATEGORIES, CategoryLegend, catTable, ChartPanel, GroupSwitch, Heatmap, monthColumns, StackedBarsH, StackedColumns } from '@/components/dashboard/charts';
import { Skeleton } from '@/components/ui/skeleton';
import { api, toQuery } from '@/lib/api';
import { useUrlFilters } from '@/lib/filters';
import { CATEGORY_PATH, formatDate, formatRelativeDays, STATUS_GROUP_LABEL, STATUS_GROUPS } from '@/lib/format';
import { PROGRESS_STATES } from '@/lib/progress';
import { cn } from '@/lib/utils';

/** Display statuses that are not Completed (the "still open" of Need immediate attention). */
const OPEN_STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'PENDING', 'ON_HOLD', 'EOS_OVERDUE', 'OVERDUE', 'REQUIRES_ATTENTION'];

/** "2027-01" -> first and last day of that month, for the eosFrom / eosTo filters. */
function monthRange(ym) {
  const [y, mo] = ym.split('-').map(Number);
  return { eosFrom: `${ym}-01`, eosTo: `${ym}-${new Date(Date.UTC(y, mo, 0)).getUTCDate()}` };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DASHBOARD_FILTERS = ['application', 'criticality', 'supportGroup', 'pic', 'serverLocation', 'environment', 'eosYear', 'priority', 'mitigationType', 'escalationTrigger', 'kategoriNotaTahun', 'phase'];

/** OS / DB / HW counts of a tile; each count opens those records on that category's EOS page (2026-11-26). */
function Breakdowns({ b, categories, label, onOpen }) {
  return (
    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
      {categories.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onOpen(c)}
          title={`Open EOS ${c}: ${label}`}
          className="flex items-center gap-1 rounded-sm outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <span className="size-2 rounded-[2px]" style={{ background: CAT_COLOR[c] }} aria-hidden />
          {c} <span className="num font-medium text-foreground">{b[c].toLocaleString('en-US')}</span>
        </button>
      ))}
    </div>
  );
}

/** A KPI tile: the tile itself is information only (decided 2026-11-25); its OS / DB / HW counts open the records. */
function Tile({ label, value, sub, b, categories, tone, onOpen }) {
  return (
    <div className="flex flex-col rounded-lg border bg-card px-4 py-3">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {tone && <span className={cn('size-1.5 rounded-full', tone === 'critical' ? 'bg-sev-critical-fill' : tone === 'warning' ? 'bg-sev-medium-fill' : 'bg-st-completed')} aria-hidden />}
        {label}
      </div>
      <div className="mt-1 text-[28px] font-semibold leading-none tracking-[-0.01em]">{value.toLocaleString('en-US')}</div>
      <div className="mt-1 text-xs text-muted-foreground">{sub}</div>
      {categories.length > 1 && <Breakdowns b={b} categories={categories} label={label} onOpen={onOpen} />}
    </div>
  );
}

function progressOf(k, c) {
  return { completed: k.completed[c], onTrack: k.ongoing[c] + k.notStarted[c], attention: k.attention[c], overdue: k.overdue[c], eosOverdue: k.eosOverdue[c] };
}

/**
 * Follow-up progress as five number cards (one per state; the last, EOS overdue, spans the row). Each category count opens the tab of
 * the same name on that category's EOS page; with one category selected the whole card does.
 */
function StateCards({ kpis, categories, onOpen }) {
  const totals = progressOf(kpis, categories.length > 1 ? 'total' : categories[0]);
  const all = Object.values(totals).reduce((a, b) => a + b, 0);
  const byCat = Object.fromEntries(categories.map((c) => [c, progressOf(kpis, c)]));
  const single = categories.length === 1 ? categories[0] : null;
  return (
    <div className="grid grid-cols-2 gap-2">
      {PROGRESS_STATES.map((st, i) => {
        const wide = PROGRESS_STATES.length % 2 === 1 && i === PROGRESS_STATES.length - 1;
        const value = totals[st.key];
        const share = all ? Math.round((value / all) * 100) : 0;
        const body = (
          <>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground" title={st.description}>
              <span className="size-2 shrink-0 rounded-full" style={{ background: st.color }} aria-hidden />
              <span className="truncate">{st.label}</span>
              {single && <ArrowRight className="ml-auto size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-60" />}
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="num text-[26px] font-semibold leading-none tracking-[-0.01em]">{value.toLocaleString('en-US')}</span>
              <span className="num text-xs text-muted-foreground">{share}%</span>
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
              <div className="h-full rounded-full" style={{ width: `${share}%`, background: st.color }} />
            </div>
            <div className="mt-1.5 truncate text-[11px] text-muted-foreground" title={st.description}>
              {st.short}
            </div>
          </>
        );
        if (single) {
          return (
            <button
              key={st.key}
              type="button"
              onClick={() => onOpen(single, st.key)}
              title={`${st.description} Select to open them.`}
              className={cn('group rounded-lg border bg-card px-3 py-2.5 text-left outline-none transition-colors hover:border-primary/30 hover:bg-accent/30 focus-visible:ring-2 focus-visible:ring-ring/50', wide && 'col-span-2')}
            >
              {body}
            </button>
          );
        }
        return (
          <div key={st.key} className={cn('rounded-lg border bg-card px-3 py-2.5', wide && 'col-span-2')}>
            {body}
            <div className="mt-2 flex flex-wrap gap-x-2.5 gap-y-0.5 border-t pt-2 text-xs text-muted-foreground">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onOpen(c, st.key)}
                  title={`Open EOS ${c}, tab ${st.label}`}
                  className="flex items-center gap-1 rounded-sm outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <span className="size-2 rounded-[2px]" style={{ background: CAT_COLOR[c] }} aria-hidden />
                  {c} <span className="num font-medium text-foreground">{byCat[c][st.key].toLocaleString('en-US')}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Tooltips of the heatmap buttons. */
const EOS_GROUP_HINT = {
  ALL: 'Every record, whatever its status',
  NOT_STARTED: 'Summary Status Not Started, blank or not in the list',
  IN_PROGRESS: 'Summary Status In progress, Pending or On hold',
  COMPLETED: 'Summary Status counts as Completed',
};

export function DashboardPage() {
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const filters = useUrlFilters('dashboard');
  const category = ['OS', 'DB', 'HW'].find((c) => c === sp.get('category')) ?? null;
  const categories = category ? [category] : CATEGORIES;
  const params = { ...filters.apiParams, category: category ?? undefined };

  const dash = useQuery({ queryKey: ['dashboard', params], queryFn: () => api.get(`/dashboard${toQuery(params)}`), placeholderData: keepPreviousData });
  const timeline = useQuery({ queryKey: ['dashboard-timeline', params], queryFn: () => api.get(`/dashboard/timeline${toQuery(params)}`), placeholderData: keepPreviousData });
  const options = useQuery({ queryKey: ['filter-options', params], queryFn: () => api.get(`/records/filter-options${toQuery(params)}`), staleTime: 60_000, placeholderData: keepPreviousData });
  /** Button above the EOS per month heatmap: ALL or a status group (2026-12-10). */
  const [heatGroup, setHeatGroup] = useState('ALL');

  /** Open the monitoring list for a category with the dashboard filters plus the clicked dimension. */
  const open = (cat, extra) => {
    navigate(`${CATEGORY_PATH[cat]}${toQuery({ ...filters.apiParams, ...extra })}`);
  };
  const setCategory = (c) =>
    setSp(
      (prev) => {
        const n = new URLSearchParams(prev);
        if (c) n.set('category', c);
        else n.delete('category');
        return n;
      },
      { replace: true },
    );

  const d = dash.data;
  const heatRows = d ? (heatGroup === 'ALL' ? d.byMonth : d.byMonthGroup[heatGroup]) : [];
  const noData = !!d && d.kpis.total.total === 0;
  const unfiltered = filters.activeCount === 0 && !category;
  const yearRows = d ? d.byYear.map((y) => ({ key: String(y.year), label: String(y.year), OS: y.OS, DB: y.DB, HW: y.HW, total: y.total })) : [];
  const thisYear = d ? d.asOf.slice(0, 4) : '';
  const keyed = (dim) => (row, c) => row.key !== '__OTHER__' && open(c, { [dim]: row.key });

  return (
    <>
      <PageHeader
        title="EOS Dashboard"
        description="End of Support exposure across operating systems, databases and hardware."
      />

      {!(noData && unfiltered) && (
      <div className="mb-5 flex flex-wrap items-start gap-3">
        <div className="flex h-8 max-w-full rounded-md border bg-card p-0.5" role="group" aria-label="Infrastructure category">
          {[null, ...CATEGORIES].map((c) => (
            <button
              key={c ?? 'all'}
              type="button"
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={cn('whitespace-nowrap rounded-[4px] px-2.5 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring/50', category === c ? 'bg-primary font-medium text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
            >
              <span className="sm:hidden">{c ?? 'All'}</span>
              <span className="hidden sm:inline">{c ? CAT_NAME[c] : 'All categories'}</span>
            </button>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <FilterBar category={category} filters={filters} options={options.data} optionsLoading={options.isLoading} searchPlaceholder="Search name, IP, application" only={DASHBOARD_FILTERS} />
        </div>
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
            <Skeleton className="h-80 xl:col-span-2" />
            <Skeleton className="h-80" />
          </div>
        </div>
      )}

      {noData && (
        <div className="rounded-lg border bg-card">
          {unfiltered ? (
            <NoDataYet className="py-20" />
          ) : (
            <EmptyState
              icon={SearchX}
              title="No records match these filters"
              description={category ? `There are no ${CAT_NAME[category].toLowerCase()} records with these filters.` : 'Adjust or clear the filters to see the overview.'}
              action={
                <Button variant="outline" onClick={() => setSp(new URLSearchParams(), { replace: true })}>
                  Show all records
                </Button>
              }
            />
          )}
        </div>
      )}

      {d && !noData && (
        <div className={cn('space-y-4 transition-opacity', dash.isFetching && 'opacity-70')}>
          {/* Headline figures */}
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.25fr_1fr_1fr_1fr] xl:grid-rows-2" aria-label="Key figures">
            <div className="flex flex-col rounded-lg border bg-card px-5 py-4 sm:col-span-2 xl:col-span-1 xl:row-span-2">
              <div className="text-xs text-muted-foreground">Monitored EOS records</div>
              <div className="mt-1 text-5xl font-semibold leading-none tracking-[-0.02em]">{d.kpis.total.total.toLocaleString('en-US')}</div>
              <div className="mt-auto pt-5">
                <div className="flex h-2 w-full gap-[2px]" role="img" aria-label={categories.map((c) => `${CAT_NAME[c]}: ${d.kpis.total[c]}`).join(', ')}>
                  {categories
                    .filter((c) => d.kpis.total[c] > 0)
                    .map((c) => (
                      <span key={c} className="h-full rounded-full" style={{ width: `${(d.kpis.total[c] / Math.max(1, d.kpis.total.total)) * 100}%`, background: CAT_COLOR[c] }} />
                    ))}
                </div>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {categories.map((c) => (
                    <li key={c}>
                      <Link to={`${CATEGORY_PATH[c]}${toQuery(filters.apiParams)}`} className="flex items-center gap-2 rounded-sm hover:underline">
                        <span className="size-2.5 rounded-[3px]" style={{ background: CAT_COLOR[c] }} />
                        <span className="flex-1 text-muted-foreground">EOS {c === 'HW' ? 'Hardware' : c}</span>
                        <span className="num font-medium">{d.kpis.total[c].toLocaleString('en-US')}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {d.noDate.total > 0 && <p className="mt-3 text-xs text-muted-foreground">{d.noDate.total} without an EOS date</p>}
              </div>
            </div>
            <Tile label="EOS overdue" value={d.kpis.eosOverdue.total} sub="EOS date overdue, not completed" b={d.kpis.eosOverdue} categories={categories} tone="critical" onOpen={(c) => open(c, { tab: 'eosOverdue' })} />
            <Tile label="Approaching EOS" value={d.kpis.approaching.total} sub={`Within the next ${d.approachingWindowMonths} months`} b={d.kpis.approaching} categories={categories} tone="warning" onOpen={(c) => open(c, { eosFrom: d.asOf, eosTo: d.approachingUntil })} />
            <Tile label="Need immediate attention" value={d.kpis.immediate.total} sub="Critical or High priority, not completed" b={d.kpis.immediate} categories={categories} tone="critical" onOpen={(c) => open(c, { priority: ['CRITICAL', 'HIGH'], actionStatus: OPEN_STATUSES })} />
            <Tile label="Target date missed" value={d.kpis.targetMissed.total} sub="Target completion date overdue, not completed" b={d.kpis.targetMissed} categories={categories} tone="critical" onOpen={(c) => open(c, { tab: 'overdue' })} />
            <Tile label="Follow-up ongoing" value={d.kpis.ongoing.total} sub="In progress, pending or on hold" b={d.kpis.ongoing} categories={categories} onOpen={(c) => open(c, { actionStatus: ['IN_PROGRESS', 'PENDING', 'ON_HOLD'] })} />
            <Tile label="Follow-up completed" value={d.kpis.completed.total} sub="Follow-up marked as completed" b={d.kpis.completed} categories={categories} tone="good" onOpen={(c) => open(c, { tab: 'completed' })} />
          </section>

          {/* Distribution over time + progress */}
          <div className="grid gap-4 xl:grid-cols-3">
            <ChartPanel
              className="xl:col-span-2"
              title="EOS dates per year"
              subtitle="Records whose EOS date falls in each year"
              legend={<CategoryLegend categories={categories} />}
              table={catTable(yearRows, 'Year', categories)}
            >
              <StackedColumns rows={yearRows} categories={categories} highlightKey={thisYear} onSelect={(row, c) => open(c, { eosYear: row.key })} height={260} />
            </ChartPanel>
            <ChartPanel
              title="Follow-up progress"
              subtitle="Follow-up status of every record"
              table={{
                columns: ['State', ...categories, ...(categories.length > 1 ? ['Total'] : [])],
                rows: [
                  ['Completed', d.kpis.completed],
                  ['On track', { OS: d.kpis.ongoing.OS + d.kpis.notStarted.OS, DB: d.kpis.ongoing.DB + d.kpis.notStarted.DB, HW: d.kpis.ongoing.HW + d.kpis.notStarted.HW, total: d.kpis.ongoing.total + d.kpis.notStarted.total }],
                  ['Requires attention', d.kpis.attention],
                  ['Target date missed', d.kpis.overdue],
                  ['EOS overdue', d.kpis.eosOverdue],
                ].map(([label, b]) => [label, ...categories.map((c) => b [c]), ...(categories.length > 1 ? [b.total] : [])]),
              }}
            >
              <div className="px-1 pt-1">
                <StateCards kpis={d.kpis} categories={categories} onOpen={(c, tab) => open(c, { tab })} />
              </div>
            </ChartPanel>
          </div>

          {/* Concentration per month over the team's 24-month report */}
          <ChartPanel
            title={`EOS per month, next ${heatRows.length} months`}
            subtitle="EOS dates per month; darker cells hold more records"
            table={{
              columns: ['Month', ...categories, ...(categories.length > 1 ? ['Total'] : [])],
              rows: heatRows.map((m) => [monthLabel(m.month, true), ...categories.map((c) => m[c]), ...(categories.length > 1 ? [m.total] : [])]),
            }}
          >
            <div className="px-2 pt-1">
              <GroupSwitch
                label="Records shown in the heatmap"
                value={heatGroup}
                onChange={setHeatGroup}
                options={['ALL', ...STATUS_GROUPS].map((g) => ({
                  key: g,
                  label: g === 'ALL' ? 'All' : STATUS_GROUP_LABEL[g],
                  hint: EOS_GROUP_HINT[g],
                  count: (g === 'ALL' ? d.byMonth : d.byMonthGroup[g]).reduce((sum, m) => sum + categories.reduce((s, c) => s + m[c], 0), 0),
                }))}
              />
            </div>
            <div className="pt-1">
              <Heatmap
                compact
                rows={categories.map((c) => ({ key: c, label: CAT_NAME[c], color: CAT_COLOR[c] }))}
                columns={monthColumns(heatRows.map((m) => m.month), d.asOf.slice(0, 7))}
                value={(c, m) => heatRows.find((x) => x.month === m)?.[c] ?? 0}
                describe={(r, col, v) => `${r.label}, EOS in ${monthLabel(col.key, true)}${heatGroup === 'ALL' ? '' : `, ${STATUS_GROUP_LABEL[heatGroup].toLowerCase()}`}: ${v.toLocaleString('en-US')} record${v === 1 ? '' : 's'}`}
                onSelect={(c, m) => open(c, { ...monthRange(m), ...(heatGroup === 'ALL' ? {} : { statusGroup: heatGroup }) })}
              />
            </div>
          </ChartPanel>

          {/* Upcoming 12 months: chart beside the nearest items */}
          <ChartPanel
            title="Next 12 months"
            subtitle="Upcoming EOS dates and target completion dates"
            legend={<CategoryLegend categories={categories} />}
            table={{
              columns: ['Month', ...categories, 'Still open'],
              rows: (timeline.data?.byMonth ?? []).map((m) => [monthLabel(m.month, true), ...categories.map((c) => m[c]), m.open]),
            }}
            dimmed={timeline.isFetching}
          >
            {timeline.data ? (
              <div className="grid gap-x-6 gap-y-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <StackedColumns
                  rows={timeline.data.byMonth.map((m) => ({ key: m.month, label: monthLabel(m.month, false), tooltipLabel: monthLabel(m.month, true), OS: m.OS, DB: m.DB, HW: m.HW, total: m.total }))}
                  categories={categories}
                  height={220}
                  onSelect={(row, c) => open(c, monthRange(row.key))}
                />
                <div className="px-2">
                  <UpcomingList title="Next EOS dates (open records)" items={timeline.data.events} empty="No open records reach EOS in the next 12 months." />
                </div>
                <div className="px-2">
                  <UpcomingList title="Target completion dates (next 90 days)" items={timeline.data.deadlines} empty="No target completion date in the next 90 days." />
                </div>
              </div>
            ) : (
              <Skeleton className="mx-2 h-56" />
            )}
          </ChartPanel>

          <div className="grid gap-4 xl:grid-cols-3">
            <ChartPanel
              className="xl:col-span-2"
              title="EOS dates per quarter"
              subtitle={'Records whose EOS date falls in each quarter, last year to ' + (Number(thisYear) + 2)}
              legend={<CategoryLegend categories={categories} />}
              table={catTable(d.byQuarter, 'Quarter', categories)}
            >
              <StackedColumns
                rows={d.byQuarter}
                categories={categories}
                height={240}
                highlightKey={d.byQuarter.find((q) => !q.isPast)?.label}
                onSelect={(row, c) => {
                  const q = d.byQuarter.find((x) => x.key === row.key);
                  open(c, { eosYear: String(q.year), eosQuarter: String(q.quarter) });
                }}
              />
            </ChartPanel>
            <ChartPanel title="Priority" subtitle="Priority of records not yet completed" legend={<CategoryLegend categories={categories} />} table={catTable(d.byPriority, 'Priority', categories)}>
              <StackedBarsH rows={d.byPriority} categories={categories} labelWidth={70} onSelect={keyed('priority')} />
            </ChartPanel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            <ChartPanel title="Mitigation action" subtitle="Tindak Lanjut chosen for each record" legend={<CategoryLegend categories={categories} />} table={catTable(d.byMitigation, 'Mitigation', categories)}>
              <StackedBarsH rows={d.byMitigation} categories={categories} labelWidth={108} onSelect={keyed('mitigationType')} />
            </ChartPanel>
            <ChartPanel title="Criticality" subtitle="Business criticality of each record" legend={<CategoryLegend categories={categories} />} table={catTable(d.byCriticality, 'Criticality', categories)}>
              <StackedBarsH rows={d.byCriticality} categories={categories} labelWidth={96} onSelect={keyed('criticality')} />
            </ChartPanel>
            <ChartPanel title="Support group" subtitle="Team responsible for each record" legend={<CategoryLegend categories={categories} />} table={catTable(d.bySupportGroup, 'Support group', categories)}>
              <StackedBarsH rows={d.bySupportGroup.filter((r) => r.key !== '__OTHER__')} categories={categories} labelWidth={90} onSelect={keyed('supportGroup')} />
              <OtherNote rows={d.bySupportGroup} noun="support groups" />
            </ChartPanel>
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <ChartPanel className="xl:col-span-2" title="Top applications" subtitle="Eight applications with the most records" legend={<CategoryLegend categories={categories} />} table={catTable(d.byApplication, 'Application', categories)}>
              <StackedBarsH rows={d.byApplication.filter((r) => r.key !== '__OTHER__')} categories={categories} labelWidth={190} onSelect={keyed('application')} />
            </ChartPanel>
            <ChartPanel title="Action status" subtitle="Follow-up status of each record" legend={<CategoryLegend categories={categories} />} table={catTable(d.byActionStatus, 'Action status', categories)}>
              <StackedBarsH rows={d.byActionStatus} categories={categories} labelWidth={124} onSelect={keyed('actionStatus')} />
            </ChartPanel>
          </div>
        </div>
      )}
    </>
  );
}

const monthLabel = (ym, withYear) => MONTHS[Number(ym.slice(5)) - 1] + (withYear ? ' ' + ym.slice(0, 4) : '');

/** The tail folded into "Other" is stated in words so it does not distort the bar scale. */
function OtherNote({ rows, noun }) {
  const row = rows.find((r) => r.key === '__OTHER__');
  if (!row) return null;
  const n = row.label.match(/\((\d+)\)/)?.[1];
  return (
    <p className="px-3 pt-1 text-xs text-muted-foreground">
      {n ? n + ' other ' + noun : 'Other ' + noun} account for <span className="num font-medium text-foreground">{row.total.toLocaleString('en-US')}</span> records (listed in the table view).
    </p>
  );
}

function UpcomingList({ title, items, empty }) {
  return (
    <div>
      <h3 className="mb-1.5 text-xs font-semibold text-muted-foreground">{title}</h3>
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y text-sm">
          {items.slice(0, 5).map((it) => (
            <li key={`${title}-${it.id}`}>
              <Link to={`/records/${it.id}`} className="flex items-center gap-2 py-1.5 hover:bg-accent/40">
                <CategoryTag category={it.category} />
                <span className="min-w-0 flex-1 truncate" title={it.subject ?? ''}>
                  {it.name ?? `Record #${it.id}`}
                </span>
                <PriorityBadge priority={it.priority} />
                <span className="num w-[86px] shrink-0 text-right text-xs text-muted-foreground" title={formatRelativeDays(it.days)}>
                  {formatDate(it.date)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
