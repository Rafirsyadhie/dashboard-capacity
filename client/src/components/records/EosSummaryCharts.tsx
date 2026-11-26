import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { PRIORITY_LABEL, type Priority } from '@/lib/format';
import { PROGRESS_STATES } from '@/lib/progress';

export interface EosSummary {
  total: number;
  completed: number;
  onTrack: number;
  attention: number;
  overdue: number;
  byPriority: Partial<Record<Priority, number>>;
  byEosYear: { year: number | null; count: number }[];
}

export const PRIORITIES: Priority[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
export const PRIORITY_BAR: Record<Priority, string> = { CRITICAL: 'bg-sev-critical', HIGH: 'bg-sev-high', MEDIUM: 'bg-sev-medium', LOW: 'bg-sev-low' };

/** EOS year colours: passed years red, this year orange, later years neutral. */
const YEAR_TONE = {
  passed: { bar: 'bg-sev-critical/70', label: 'EOS passed' },
  current: { bar: 'bg-sev-high', label: 'This year' },
  upcoming: { bar: 'bg-primary/60', label: 'Upcoming' },
} as const;

export function Card({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-lg border bg-card px-4 py-3', className)} aria-label={title}>
      <h2 className="mb-2.5 text-xs font-medium text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

/**
 * Short charts above the EOS tables (requested 2026-11-25): follow-up status, priority and EOS
 * year of the records matching the filters (whatever the tab). Each part narrows the table.
 * On phones only the status card is shown, so the table stays near the top.
 */
export function EosSummaryCharts({
  summary,
  activeTab,
  activePriority,
  activeYears,
  onTab,
  onPriority,
  onYear,
}: {
  summary: EosSummary | undefined;
  activeTab: string;
  activePriority: string[];
  activeYears: string[];
  onTab: (tab: string) => void;
  onPriority: (p: Priority) => void;
  onYear: (year: number) => void;
}) {
  const total = summary?.total ?? 0;
  const maxPriority = Math.max(1, ...PRIORITIES.map((p) => summary?.byPriority[p] ?? 0));
  const years = (summary?.byEosYear ?? []).filter((y) => y.year !== null) as { year: number; count: number }[];
  const noDate = summary?.byEosYear.find((y) => y.year === null)?.count ?? 0;
  const maxYear = Math.max(1, ...years.map((y) => y.count));
  const thisYear = new Date().getFullYear();
  // Continuous axis: years without records stay as an empty slot, so gaps are visible.
  const yearAxis: { year: number; count: number }[] = [];
  if (years.length) for (let y = Math.min(...years.map((x) => x.year)); y <= Math.max(...years.map((x) => x.year)); y++) yearAxis.push({ year: y, count: years.find((x) => x.year === y)?.count ?? 0 });
  // Full years when they fit, otherwise 'YY.
  const shortYears = yearAxis.length > 8;

  return (
    <div className="mb-4 grid gap-3 md:grid-cols-3">
      <Card title="Action status">
        <div className="mb-2.5 flex h-2.5 gap-[2px] overflow-hidden rounded-full bg-muted" aria-hidden>
          {PROGRESS_STATES.map((st) => {
            const v = summary?.[st.key] ?? 0;
            return v ? <div key={st.key} style={{ width: `${(v / Math.max(1, total)) * 100}%`, background: st.color }} /> : null;
          })}
        </div>
        <ul className="space-y-0.5">
          {PROGRESS_STATES.map((st) => {
            const v = summary?.[st.key] ?? 0;
            const active = activeTab === st.key;
            return (
              <li key={st.key}>
                <button
                  type="button"
                  onClick={() => onTab(active ? 'all' : st.key)}
                  title={st.description}
                  aria-pressed={active}
                  className={cn('flex w-full items-center gap-2 rounded-sm px-1 py-0.5 text-left text-sm outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring/50', active && 'bg-accent')}
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ background: st.color }} aria-hidden />
                  <span className="flex-1 truncate text-muted-foreground">{st.label}</span>
                  <span className="num font-medium">{v.toLocaleString('en-US')}</span>
                  <span className="num w-9 text-right text-xs text-muted-foreground">{total ? Math.round((v / total) * 100) : 0}%</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card title="Priority" className="hidden md:block">
        <ul className="space-y-1.5">
          {PRIORITIES.map((p) => {
            const v = summary?.byPriority[p] ?? 0;
            const active = activePriority.includes(p);
            return (
              <li key={p}>
                <button
                  type="button"
                  onClick={() => onPriority(p)}
                  aria-pressed={active}
                  title={`Show ${PRIORITY_LABEL[p]} records`}
                  className={cn('flex w-full items-center gap-2 rounded-sm px-1 py-0.5 text-left text-sm outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring/50', active && 'bg-accent')}
                >
                  <span className="w-[62px] shrink-0 text-muted-foreground">{PRIORITY_LABEL[p]}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <span className={cn('block h-full rounded-full', PRIORITY_BAR[p])} style={{ width: `${(v / maxPriority) * 100}%` }} />
                  </span>
                  <span className="num w-7 text-right font-medium">{v.toLocaleString('en-US')}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card title="Records per EOS year" className="hidden md:block">
        {years.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No EOS dates</p>
        ) : (
          <div className="flex h-[92px] items-end gap-1 border-b border-border">
            {yearAxis.map((y) => {
              const active = activeYears.includes(String(y.year));
              const tone = y.year < thisYear ? 'passed' : y.year === thisYear ? 'current' : 'upcoming';
              return (
                <button
                  key={y.year}
                  type="button"
                  disabled={y.count === 0}
                  onClick={() => onYear(y.year)}
                  aria-pressed={active}
                  title={`EOS in ${y.year}: ${y.count} record${y.count === 1 ? '' : 's'}${tone === 'passed' ? ' (EOS passed)' : ''}`}
                  aria-label={`EOS in ${y.year}: ${y.count} record${y.count === 1 ? '' : 's'}`}
                  className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-default"
                >
                  {y.count > 0 && <span className="num text-[11px] font-medium leading-none text-foreground">{y.count}</span>}
                  <span
                    className={cn(
                      'w-full max-w-[22px] rounded-t-[3px] transition-opacity group-enabled:group-hover:opacity-80',
                      y.count === 0 ? 'bg-transparent' : YEAR_TONE[tone].bar,
                      active && 'ring-2 ring-ring ring-offset-1',
                    )}
                    style={{ height: y.count ? `${Math.max(6, (y.count / maxYear) * 60)}px` : '0px' }}
                  />
                </button>
              );
            })}
          </div>
        )}
        {years.length > 0 && (
          <div className="mt-1 flex gap-1" aria-hidden>
            {yearAxis.map((y) => (
              <span key={y.year} className={cn('num min-w-0 flex-1 text-center text-[10px] leading-none', y.year === thisYear ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
                {shortYears ? `'${String(y.year).slice(2)}` : y.year}
              </span>
            ))}
          </div>
        )}
        <ul className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground" aria-label="Legend">
          {(['passed', 'current', 'upcoming'] as const).map((t) => (
            <li key={t} className="flex items-center gap-1">
              <span className={cn('inline-block size-2 rounded-[2px]', YEAR_TONE[t].bar)} aria-hidden />
              {YEAR_TONE[t].label}
            </li>
          ))}
          {noDate > 0 && <li>{noDate} without EOS date</li>}
        </ul>
      </Card>
    </div>
  );
}
