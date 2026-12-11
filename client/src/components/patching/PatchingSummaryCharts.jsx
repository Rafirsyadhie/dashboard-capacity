import { Card, filteredNote, PRIORITIES, PRIORITY_BAR, Row } from '@/components/records/EosSummaryCharts';
import { PRIORITY_LABEL } from '@/lib/format';
import { SLA_STATUS_HINT } from '@/lib/patching';
import { cn } from '@/lib/utils';

/**
 * The Action status card, laid out like the EOS one (2026-12-09): one stacked bar and a row per
 * Action status · app, most urgent first, with count and share. Each finding has one action status,
 * so the parts add up to 100%. One row is chosen at a time, like the EOS card (2026-12-11): a row opens
 * its tab (again: back to All); Unmapped has no tab, so it shows only the Unmapped findings on the All
 * tab, and shows only when there are any (In progress has a tab since 2026-12-11).
 */
const STATUS_ITEMS = [
  { key: 'SLA_OVERDUE', tab: 'slaPassed', label: 'SLA overdue', color: 'bg-sev-critical-fill', hint: 'SLA due (First Seen + 180 days) is overdue and Status is not Done.' },
  { key: 'OVERDUE', tab: 'overdue', label: 'Target date missed', color: 'bg-st-overdue', hint: 'Target completion date overdue, SLA not overdue yet, and Status is not Done. The Target date missed tab also lists SLA overdue findings whose target date is missed.' },
  { key: 'IN_PROGRESS', tab: 'inProgress', label: 'In progress', color: 'bg-st-progress', hint: 'Status says the work is ongoing, nothing overdue.' },
  { key: 'NOT_STARTED', tab: 'notStarted', label: 'Not started', color: 'bg-st-notstarted', hint: 'Status is blank and the target completion date is not overdue yet.' },
  { key: 'UNMAPPED', label: 'Unmapped', color: 'bg-st-unmapped', hint: 'Status has a value the app does not know yet.', optional: true },
  { key: 'COMPLETED', tab: 'completed', label: 'Completed', color: 'bg-st-completed', hint: 'Status is Done.' },
];
const SLA_ORDER = [
  { key: 'PASSED', bar: 'bg-sev-critical-fill', label: 'SLA overdue' },
  { key: 'WITHIN_30', bar: 'bg-sev-high-fill', label: 'Within 30 days' },
  { key: 'LATER', bar: 'bg-sev-low-fill', label: 'More than 30 days' },
  { key: 'NO_DATE', bar: 'bg-muted-foreground/40', label: 'No SLA date' },
  { key: 'RESOLVED', bar: 'bg-st-completed', label: 'Completed' },
];

/**
 * Short charts above the Patching table, like the EOS pages: action status, priority and SLA due
 * of the findings matching the filters (whatever the tab). Action status is drawn like the EOS
 * card (see STATUS_ITEMS). Priority and SLA due rows toggle their filter.
 * On phones only the action status card is shown.
 */
export function PatchingSummaryCharts({
  summary,
  active,
  onToggle,
  activeTab,
  tabLabel,
  onPick,
}) {
  const charts = summary?.charts;
  const max = (rec) => Math.max(1, ...Object.values(rec ?? {}));
  const sum = (rec) => Object.values(rec ?? {}).reduce((a, b) => a + b, 0);
  const is = (key, value) => (active[key] ?? []).includes(value);
  const byStatus = charts?.actionStatus ?? {};
  const total = sum(byStatus);
  const statusItems = STATUS_ITEMS.filter((a) => !a.optional || byStatus[a.key] || is('actionStatus', a.key));
  // Cross-filter (2026-12-11): each card follows the other cards' choices, not its own (it stays whole, other rows dimmed).
  const isChosen = (a) => (a.tab ? activeTab === a.tab : is('actionStatus', a.key));
  const statusChosen = statusItems.some(isChosen);
  const priorities = active.priority ?? [];
  const slas = active.slaStatus ?? [];
  const actionName = is('actionStatus', 'UNMAPPED') ? 'Unmapped' : tabLabel;
  const priorityNames = priorities.map((p) => PRIORITY_LABEL[p]);
  const slaNames = SLA_ORDER.filter((s) => slas.includes(s.key)).map((s) => s.label);
  return (
    <div className="mb-4 grid gap-3 md:grid-cols-3">
      <Card title="Action status" note={filteredNote([...priorityNames, ...slaNames])}>
        <div className="mb-2.5 flex h-2.5 gap-[2px] overflow-hidden rounded-full bg-muted" aria-hidden>
          {statusItems.map((a) => {
            const v = byStatus[a.key] ?? 0;
            return v ? <div key={a.key} className={cn(a.color, statusChosen && !isChosen(a) && 'opacity-40')} style={{ width: `${(v / Math.max(1, total)) * 100}%` }} /> : null;
          })}
        </div>
        <ul className="space-y-0.5">
          {statusItems.map((a) => {
            const v = byStatus[a.key] ?? 0;
            const selected = isChosen(a);
            return (
              <li key={a.key}>
                <button
                  type="button"
                  onClick={() => (a.tab ? onPick(selected ? 'all' : a.tab, false) : onPick('all', !selected))}
                  title={a.tab ? `${a.hint} Opens the ${a.label} tab.` : `${a.hint} Shows only these findings.`}
                  aria-pressed={selected}
                  className={cn('flex w-full items-center gap-2 rounded-sm px-1 py-0.5 text-left text-sm outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring/50', selected && 'bg-accent', statusChosen && !selected && 'opacity-50')}
                >
                  <span className={cn('size-2 shrink-0 rounded-full', a.color)} aria-hidden />
                  <span className="flex-1 truncate text-muted-foreground">{a.label}</span>
                  <span className="num font-medium">{v.toLocaleString('en-US')}</span>
                  <span className="num w-9 text-right text-xs text-muted-foreground">{total ? Math.round((v / total) * 100) : 0}%</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>
      <Card title="Priority" note={filteredNote([actionName, ...slaNames])} className="hidden md:block">
        <ul className="space-y-1.5">
          {PRIORITIES.map((p) => (
            <Row key={p} label={PRIORITY_LABEL[p]} value={charts?.priority[p] ?? 0} max={max(charts?.priority)} total={sum(charts?.priority)} bar={PRIORITY_BAR[p]} active={is('priority', p)} dimmed={priorities.length > 0 && !is('priority', p)} title={`Show ${PRIORITY_LABEL[p]} findings`} onClick={() => onToggle('priority', p)} />
          ))}
        </ul>
      </Card>
      <Card title="SLA due" note={filteredNote([actionName, ...priorityNames])} className="hidden md:block">
        <ul className="space-y-1.5">
          {SLA_ORDER.map((sl) => (
            <Row key={sl.key} label={sl.label} value={charts?.sla[sl.key] ?? 0} max={max(charts?.sla)} total={sum(charts?.sla)} bar={sl.bar} active={is('slaStatus', sl.key)} dimmed={slas.length > 0 && !is('slaStatus', sl.key)} title={SLA_STATUS_HINT[sl.key]} onClick={() => onToggle('slaStatus', sl.key)} />
          ))}
        </ul>
      </Card>
    </div>
  );
}
