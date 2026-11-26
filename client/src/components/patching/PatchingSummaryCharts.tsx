import { Card, PRIORITIES, PRIORITY_BAR } from '@/components/records/EosSummaryCharts';
import { PRIORITY_LABEL } from '@/lib/format';
import { SLA_STATUS_HINT, type PatchingSummary, type SlaStatus } from '@/lib/patching';
import { cn } from '@/lib/utils';

/**
 * The Action status card lists the page tabs (except All and Due in 30 days), with the tab counts.
 * The groups overlap (a finding can be Overdue and SLA passed), so there is no stacked bar.
 */
const TAB_ITEMS: { tab: string; label: string; dot: string; hint: string }[] = [
  { tab: 'overdue', label: 'Overdue', dot: 'bg-st-overdue', hint: 'Timeline passed and Status is not Done.' },
  { tab: 'slaPassed', label: 'SLA passed', dot: 'bg-sev-high', hint: 'SLA due (First Seen + sla_cisa days) has passed and the finding is not both Done and CLOSED.' },
  { tab: 'notStarted', label: 'Not started', dot: 'bg-st-notstarted', hint: 'Status is blank and the Timeline has not passed.' },
  { tab: 'completed', label: 'Completed', dot: 'bg-st-completed', hint: 'vuln_status is CLOSED and Status is Done.' },
];
const SLA_ORDER: { key: SlaStatus; bar: string; label: string }[] = [
  { key: 'PASSED', bar: 'bg-sev-critical', label: 'SLA passed' },
  { key: 'WITHIN_30', bar: 'bg-sev-high', label: 'Within 30 days' },
  { key: 'LATER', bar: 'bg-sev-low', label: 'Later' },
  { key: 'NO_DATE', bar: 'bg-muted-foreground/40', label: 'No SLA date' },
  { key: 'RESOLVED', bar: 'bg-st-completed', label: 'Resolved' },
];

function Row({ label, value, max, total, bar, active, title, onClick }: { label: string; value: number; max: number; total?: number; bar: string; active: boolean; title?: string; onClick: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        title={title}
        className={cn('flex w-full items-center gap-2 rounded-sm px-1 py-0.5 text-left text-sm outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring/50', active && 'bg-accent')}
      >
        <span className="w-[112px] shrink-0 truncate text-muted-foreground">{label}</span>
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
 * Short charts above the Patching table, like the EOS pages: action status, priority and SLA due
 * of the findings matching the filters (whatever the tab). Action status lists the page tabs
 * (Overdue, SLA passed, Not started, Completed) with their counts; a row opens its tab (again:
 * back to All). Priority and SLA due rows toggle their filter.
 * On phones only the action status card is shown.
 */
export function PatchingSummaryCharts({
  summary,
  active,
  onToggle,
  activeTab,
  onTab,
}: {
  summary: PatchingSummary | undefined;
  active: Record<string, string[]>;
  onToggle: (key: string, value: string) => void;
  activeTab: string;
  onTab: (tab: string) => void;
}) {
  const charts = summary?.charts;
  const tabs = summary?.tabs;
  const total = tabs?.all ?? 0;
  const max = (rec: Record<string, number> | undefined) => Math.max(1, ...Object.values(rec ?? {}));
  const is = (key: string, value: string) => (active[key] ?? []).includes(value);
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
