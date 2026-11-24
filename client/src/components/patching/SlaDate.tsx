import { daysUntil } from '@/lib/inventory';
import { formatDate, formatRelativeDays } from '@/lib/format';
import { SLA_STATUS_DOT, SLA_STATUS_LABEL, SLA_STATUS_TEXT, type SlaStatus } from '@/lib/patching';
import { cn } from '@/lib/utils';

/** The SLA due date with its status: a dot plus colour, and the status in the tooltip (colour is never the only signal). */
export function SlaDate({ date, status, className }: { date: string | null; status: SlaStatus; className?: string }) {
  if (!date) {
    return (
      <span className={cn('text-muted-foreground', className)} title="First Seen or sla_cisa is empty">
        —
      </span>
    );
  }
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap num', SLA_STATUS_TEXT[status], className)} title={`${SLA_STATUS_LABEL[status]} · ${formatRelativeDays(daysUntil(date))}`}>
      <span aria-hidden className={cn('size-2 shrink-0 rounded-full', SLA_STATUS_DOT[status])} />
      {formatDate(date)}
      <span className="sr-only"> ({SLA_STATUS_LABEL[status]})</span>
    </span>
  );
}
