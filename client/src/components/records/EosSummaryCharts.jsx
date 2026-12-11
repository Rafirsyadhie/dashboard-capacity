import { cn } from '@/lib/utils';
import { EOS_DUE_HINT, EOS_DUE_LABEL, PRIORITY_LABEL } from '@/lib/format';
import { PROGRESS_STATES } from '@/lib/progress';

export const PRIORITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
export const PRIORITY_BAR = { CRITICAL: 'bg-sev-critical-fill', HIGH: 'bg-sev-high-fill', MEDIUM: 'bg-sev-medium-fill', LOW: 'bg-sev-low-fill' };

/** Action status card: most urgent first (EOS overdue → Completed); each record counts once. */
const STATUS_ORDER = [...PROGRESS_STATES].reverse();

/** EOS due card (replaced Records per EOS year on 2026-12-02), like Patching's SLA due. */
const EOS_DUE_ORDER = [
  { key: 'PASSED', bar: 'bg-sev-critical-fill' },
  { key: 'WITHIN_6', bar: 'bg-sev-high-fill' },
  { key: 'LATER', bar: 'bg-sev-low-fill' },
  { key: 'NO_DATE', bar: 'bg-muted-foreground/40' },
  { key: 'COMPLETED', bar: 'bg-st-completed' },
];

/** "Filtered: EOS overdue · High": the choices of the other cards that narrow this one (2026-12-11). */
export function filteredNote(parts) {
  const shown = parts.filter(Boolean);
  return shown.length ? `Filtered: ${shown.join(' · ')}` : null;
}

export function Card({ title, note, children, className }) {
  return (
    <section className={cn('rounded-lg border bg-card px-4 py-3', className)} aria-label={title}>
      <h2 className="mb-2.5 flex min-w-0 items-baseline gap-2 text-xs font-medium text-muted-foreground">
        <span className="shrink-0">{title}</span>
        {note && (
          <span className="truncate font-normal text-muted-foreground/80" title={note}>
            {note}
          </span>
        )}
      </h2>
      {children}
    </section>
  );
}

/** One clickable bar row (EOS due, and the Patching cards). `dimmed`: another row of the card is chosen. */
export function Row({ label, value, max, total, bar, active, dimmed, title, onClick }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        title={title}
        className={cn('flex w-full items-center gap-2 rounded-sm px-1 py-0.5 text-left text-sm outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring/50', active && 'bg-accent', dimmed && 'opacity-50')}
      >
        <span className="w-[112px] shrink-0 truncate text-muted-foreground xl:w-[128px]">{label}</span>
        <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
          <span className={cn('block h-full rounded-full', bar)} style={{ width: `${(value / Math.max(1, max)) * 100}%` }} />
        </span>
        <span className="num w-7 text-right font-medium">{value.toLocaleString('en-US')}</span>
        {total !== undefined && <span className="num w-9 text-right text-xs text-muted-foreground">{total ? Math.round((value / total) * 100) : 0}%</span>}
      </button>
    </li>
  );
}

/**
 * Short charts above the EOS tables (requested 2026-11-25): follow-up status, priority and EOS
 * due. Each part narrows the table. The cards cross-filter (2026-12-11): each follows the choices of
 * the other cards (Priority and EOS due follow the tab) but not its own, which stays whole with the
 * other rows dimmed. On phones only the status card is shown, so the table stays near the top.
 */
export function EosSummaryCharts({
  summary,
  activeTab,
  tabLabel,
  activePriority,
  activeEosDue,
  onTab,
  onPriority,
  onEosDue,
}) {
  const states = summary?.states ?? {};
  const total = Object.values(states).reduce((a, b) => a + b, 0);
  const stateChosen = STATUS_ORDER.some((st) => st.key === activeTab);
  const maxPriority = Math.max(1, ...PRIORITIES.map((p) => summary?.byPriority[p] ?? 0));
  const priorityTotal = PRIORITIES.reduce((a, p) => a + (summary?.byPriority[p] ?? 0), 0);
  const due = summary?.byEosDue ?? {};
  const maxDue = Math.max(1, ...Object.values(due));
  const dueTotal = Object.values(due).reduce((a, b) => a + b, 0);
  const priorityNames = activePriority.map((p) => PRIORITY_LABEL[p]);
  const dueNames = activeEosDue.map((d) => EOS_DUE_LABEL[d]);

  return (
    <div className="mb-4 grid gap-3 md:grid-cols-3">
      <Card title="Action status" note={filteredNote([...priorityNames, ...dueNames])}>
        <div className="mb-2.5 flex h-2.5 gap-[2px] overflow-hidden rounded-full bg-muted" aria-hidden>
          {STATUS_ORDER.map((st) => {
            const v = states[st.key] ?? 0;
            return v ? <div key={st.key} className={cn(stateChosen && activeTab !== st.key && 'opacity-40')} style={{ width: `${(v / Math.max(1, total)) * 100}%`, background: st.color }} /> : null;
          })}
        </div>
        <ul className="space-y-0.5">
          {STATUS_ORDER.map((st) => {
            const v = states[st.key] ?? 0;
            const active = activeTab === st.key;
            return (
              <li key={st.key}>
                <button
                  type="button"
                  onClick={() => onTab(active ? 'all' : st.key)}
                  title={st.description}
                  aria-pressed={active}
                  className={cn('flex w-full items-center gap-2 rounded-sm px-1 py-0.5 text-left text-sm outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring/50', active && 'bg-accent', stateChosen && !active && 'opacity-50')}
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

      <Card title="Priority" note={filteredNote([tabLabel, ...dueNames])} className="hidden md:block">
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
                  className={cn('flex w-full items-center gap-2 rounded-sm px-1 py-0.5 text-left text-sm outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring/50', active && 'bg-accent', activePriority.length > 0 && !active && 'opacity-50')}
                >
                  <span className="w-[62px] shrink-0 text-muted-foreground">{PRIORITY_LABEL[p]}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <span className={cn('block h-full rounded-full', PRIORITY_BAR[p])} style={{ width: `${(v / maxPriority) * 100}%` }} />
                  </span>
                  <span className="num w-7 text-right font-medium">{v.toLocaleString('en-US')}</span>
                  <span className="num w-9 text-right text-xs text-muted-foreground">{priorityTotal ? Math.round((v / priorityTotal) * 100) : 0}%</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card title="EOS due" note={filteredNote([tabLabel, ...priorityNames])} className="hidden md:block">
        <ul className="space-y-1.5">
          {EOS_DUE_ORDER.map((d) => (
            <Row
              key={d.key}
              label={EOS_DUE_LABEL[d.key]}
              value={due[d.key] ?? 0}
              max={maxDue}
              total={dueTotal}
              bar={d.bar}
              active={activeEosDue.includes(d.key)}
              dimmed={activeEosDue.length > 0 && !activeEosDue.includes(d.key)}
              title={EOS_DUE_HINT[d.key]}
              onClick={() => onEosDue(d.key)}
            />
          ))}
        </ul>
      </Card>
    </div>
  );
}
