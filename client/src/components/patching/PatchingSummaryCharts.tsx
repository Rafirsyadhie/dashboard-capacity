import { Card, PRIORITIES, PRIORITY_BAR } from '@/components/records/EosSummaryCharts';
import { PRIORITY_LABEL } from '@/lib/format';
import { PATCHING_ACTION_STATUS_LABEL, SLA_STATUS_LABEL, type PatchingActionStatus, type PatchingSummary, type SlaStatus } from '@/lib/patching';
import { cn } from '@/lib/utils';

const ACTION_ORDER: { key: PatchingActionStatus; bar: string; hint: string }[] = [
  { key: 'OVERDUE', bar: 'bg-st-overdue', hint: 'Timeline passed and Status is not Done.' },
  { key: 'NOT_STARTED', bar: 'bg-st-notstarted', hint: 'Status is blank.' },
  { key: 'IN_PROGRESS', bar: 'bg-st-progress', hint: 'Status is Not Done.' },
  { key: 'COMPLETED', bar: 'bg-st-completed', hint: 'Status is Done.' },
  { key: 'UNMAPPED', bar: 'bg-st-unmapped', hint: 'Status has another value; it is not guessed.' },
];
const SLA_ORDER: { key: SlaStatus; bar: string; label: string }[] = [
  { key: 'PASSED', bar: 'bg-sev-critical', label: 'SLA passed' },
  { key: 'WITHIN_30', bar: 'bg-sev-high', label: 'Within 30 days' },
  { key: 'LATER', bar: 'bg-sev-low', label: 'Later' },
  { key: 'NO_DATE', bar: 'bg-muted-foreground/40', label: 'No SLA date' },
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
 * of the findings matching the filters (whatever the tab). Each row toggles that filter.
 * On phones only the action status card is shown.
 */
export function PatchingSummaryCharts({ summary, active, onToggle }: { summary: PatchingSummary | undefined; active: Record<string, string[]>; onToggle: (key: string, value: string) => void }) {
  const charts = summary?.charts;
  const total = Object.values(charts?.actionStatus ?? {}).reduce((a, b) => a + b, 0);
  const max = (rec: Record<string, number> | undefined) => Math.max(1, ...Object.values(rec ?? {}));
  const is = (key: string, value: string) => (active[key] ?? []).includes(value);
  return (
    <div className="mb-4 grid gap-3 md:grid-cols-3">
      <Card title="Action status">
        <ul className="space-y-1">
          {ACTION_ORDER.map((a) => (
            <Row
              key={a.key}
              label={PATCHING_ACTION_STATUS_LABEL[a.key]}
              value={charts?.actionStatus[a.key] ?? 0}
              max={max(charts?.actionStatus)}
              total={total}
              bar={a.bar}
              active={is('actionStatus', a.key)}
              title={a.hint}
              onClick={() => onToggle('actionStatus', a.key)}
            />
          ))}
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
            <Row key={sl.key} label={sl.label} value={charts?.sla[sl.key] ?? 0} max={max(charts?.sla)} total={total} bar={sl.bar} active={is('slaStatus', sl.key)} title={`${SLA_STATUS_LABEL[sl.key]} (First Seen + sla_cisa days)`} onClick={() => onToggle('slaStatus', sl.key)} />
          ))}
        </ul>
      </Card>
    </div>
  );
}
