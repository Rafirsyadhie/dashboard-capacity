import { cn } from '@/lib/utils';
import {
  CATEGORY_LABEL,
  MITIGATION_LABEL,
  PHASE_LABEL,
  PRIORITY_LABEL,
  PATCHING_STATUS_LABEL,
  STATUS_LABEL,
  type BadgeStatus,
  type Category,
  type Mitigation,
  type Phase,
  type Priority,
} from '@/lib/format';

/*
 * Status vocabulary. Shape rule: badges use the 4px radius (rounded-sm); colour is
 * never the only signal — every badge carries its text label.
 */

const base = 'inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap leading-4';

const PRIORITY_STYLE: Record<Priority, string> = {
  CRITICAL: 'bg-sev-critical-soft text-sev-critical',
  HIGH: 'bg-sev-high-soft text-sev-high',
  MEDIUM: 'bg-sev-medium-soft text-sev-medium',
  LOW: 'bg-sev-low-soft text-sev-low',
};

const PRIORITY_BARS: Record<Priority, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };

export function PriorityBadge({ priority, className }: { priority: Priority | null | undefined; className?: string }) {
  if (!priority) return <span className="text-muted-foreground">—</span>;
  const bars = PRIORITY_BARS[priority];
  return (
    <span className={cn(base, PRIORITY_STYLE[priority], className)}>
      <span aria-hidden className="flex items-end gap-px">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={cn('w-[3px] rounded-[1px] bg-current', i > bars && 'opacity-25')} style={{ height: 3 + i * 2 }} />
        ))}
      </span>
      {PRIORITY_LABEL[priority]}
    </span>
  );
}

const STATUS_STYLE: Record<BadgeStatus, string> = {
  NOT_STARTED: 'bg-st-notstarted-soft text-st-notstarted',
  IN_PROGRESS: 'bg-st-progress-soft text-st-progress',
  PENDING: 'bg-st-pending-soft text-st-pending',
  ON_HOLD: 'bg-st-hold-soft text-st-hold',
  COMPLETED: 'bg-st-completed-soft text-st-completed',
  OVERDUE: 'bg-st-overdue-soft text-st-overdue',
  SLA_OVERDUE: 'bg-sev-critical-soft text-sev-critical',
  REQUIRES_ATTENTION: 'bg-st-attention-soft text-st-attention',
  UNMAPPED: 'bg-st-unmapped-soft text-st-unmapped',
};

/** `patching` uses the Patching wording (OVERDUE = "Timeline missed"); the EOS pages say "Overdue". */
export function StatusBadge({ status, patching = false, className }: { status: BadgeStatus | null | undefined; patching?: boolean; className?: string }) {
  if (!status) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={cn(base, STATUS_STYLE[status], className)}>
      <span aria-hidden className={cn('size-1.5 rounded-full bg-current', status === 'NOT_STARTED' && 'bg-transparent ring-1 ring-current')} />
      {(patching ? PATCHING_STATUS_LABEL : STATUS_LABEL)[status]}
    </span>
  );
}

const CATEGORY_STYLE: Record<Category, string> = {
  OS: 'text-cat-os border-cat-os/30',
  DB: 'text-cat-db border-cat-db/30',
  HW: 'text-cat-hw border-cat-hw/30',
};

export function CategoryTag({ category, long = false, className }: { category: Category; long?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-sm border bg-card px-1.5 py-px text-[11px] font-semibold tracking-wide', CATEGORY_STYLE[category], className)}>
      {long ? CATEGORY_LABEL[category] : category}
    </span>
  );
}

const PHASE_STYLE: Record<Phase, string> = {
  REACHED: 'text-sev-critical',
  IMMEDIATE: 'text-sev-high',
  MEDIUM_TERM: 'text-sev-medium',
  LONG_TERM: 'text-sev-low',
  MONITOR: 'text-muted-foreground',
  NO_DATE: 'text-st-unmapped',
};

export function PhaseLabel({ phase, className }: { phase: Phase | null | undefined; className?: string }) {
  if (!phase) return <span className="text-muted-foreground">—</span>;
  return <span className={cn('text-xs font-medium', PHASE_STYLE[phase], className)}>{PHASE_LABEL[phase]}</span>;
}

export function MitigationLabel({ type, raw }: { type: Mitigation | null | undefined; raw?: string | null }) {
  if (!type || type === 'UNDECIDED') return <span className="text-st-attention text-xs font-medium">{raw ? raw : 'Undecided'}</span>;
  return <span className="text-foreground">{raw && raw !== MITIGATION_LABEL[type] ? raw : MITIGATION_LABEL[type]}</span>;
}
