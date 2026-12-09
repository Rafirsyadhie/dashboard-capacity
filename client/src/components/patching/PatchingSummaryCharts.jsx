import { Card, PRIORITIES, PRIORITY_BAR, Row } from '@/components/records/EosSummaryCharts';
import { PRIORITY_LABEL } from '@/lib/format';
import { SLA_STATUS_HINT } from '@/lib/patching';
import { cn } from '@/lib/utils';

/**
 * The Action status card lists the page tabs (except All and Due in 30 days), with the tab counts.
 * The groups overlap (a finding can be SLA overdue and Target date missed), so there is no stacked bar.
 */
const TAB_ITEMS = [
  { tab: 'slaPassed', label: 'SLA overdue', dot: 'bg-sev-critical-fill', hint: 'SLA due (First Seen + SLA CISO days) is overdue and Status is not Done.' },
  { tab: 'overdue', label: 'Target date missed', dot: 'bg-st-overdue', hint: 'Target completion date overdue and Status is not Done.' },
  { tab: 'notStarted', label: 'Not started', dot: 'bg-st-notstarted', hint: 'Status is blank and the target completion date is not overdue yet.' },
  { tab: 'completed', label: 'Completed', dot: 'bg-st-completed', hint: 'Status is Done.' },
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
 * of the findings matching the filters (whatever the tab). Action status lists the page tabs
 * (SLA overdue, Target date missed, Not started, Completed) with their counts; a row opens its tab (again:
 * back to All). Priority and SLA due rows toggle their filter.
 * On phones only the action status card is shown.
 */
export function PatchingSummaryCharts({
  summary,
  active,
  onToggle,
  activeTab,
  onTab,
}) {
  const charts = summary?.charts;
  const tabs = summary?.tabs;
  const total = tabs?.all ?? 0;
  const max = (rec) => Math.max(1, ...Object.values(rec ?? {}));
  const is = (key, value) => (active[key] ?? []).includes(value);
  return (
    <div className="mb-4 grid gap-3 md:grid-cols-3">
      {/* The page tabs with their counts, as bars like the Priority card; a full bar = every finding. A row opens its tab. */}
      <Card title="Action status">
        <ul className="space-y-1.5">
          {TAB_ITEMS.map((a) => {
            const selected = activeTab === a.tab;
            return (
              <Row
                key={a.tab}
                label={a.label}
                value={tabs?.[a.tab] ?? 0}
                max={total}
                bar={a.dot}
                active={selected}
                title={`${a.hint} Opens the ${a.label} tab.`}
                onClick={() => onTab(selected ? 'all' : a.tab)}
              />
            );
          })}
        </ul>
      </Card>
      <Card title="Priority" className="hidden md:block">
        <ul className="space-y-1.5">
          {PRIORITIES.map((p) => (
            <Row key={p} label={PRIORITY_LABEL[p]} value={charts?.priority[p] ?? 0} max={max(charts?.priority)} bar={PRIORITY_BAR[p]} active={is('priority', p)} title={`Show ${PRIORITY_LABEL[p]} findings`} onClick={() => onToggle('priority', p)} />
          ))}
        </ul>
      </Card>
      <Card title="SLA due" className="hidden md:block">
        <ul className="space-y-1.5">
          {SLA_ORDER.map((sl) => (
            <Row key={sl.key} label={sl.label} value={charts?.sla[sl.key] ?? 0} max={max(charts?.sla)} total={total} bar={sl.bar} active={is('slaStatus', sl.key)} title={SLA_STATUS_HINT[sl.key]} onClick={() => onToggle('slaStatus', sl.key)} />
          ))}
        </ul>
      </Card>
    </div>
  );
}
