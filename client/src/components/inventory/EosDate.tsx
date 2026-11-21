import { daysUntil, EOS_STATUS_DOT, EOS_STATUS_LABEL, EOS_STATUS_TEXT, type EosStatus } from '@/lib/inventory';
import { formatDate, formatRelativeDays } from '@/lib/format';
import { cn } from '@/lib/utils';

/** An EOS date with its status: a dot plus colour, and the status in the tooltip (colour is never the only signal). */
export function EosDate({ date, status, raw, source, className }: { date: string | null; status: EosStatus; raw?: string | null; source?: string | null; className?: string }) {
  if (!date) {
    if (raw) {
      return (
        <span className={cn('whitespace-nowrap text-muted-foreground italic', className)} title={`"${raw}" is not a valid date, so it is not used for EOS`}>
          {raw}
        </span>
      );
    }
    return <span className={cn('text-muted-foreground', className)} title={source === undefined ? 'No EOS date' : 'No matching EOS record'}>—</span>;
  }
  const title = [EOS_STATUS_LABEL[status], formatRelativeDays(daysUntil(date)), source].filter(Boolean).join(' · ');
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap num', EOS_STATUS_TEXT[status], className)} title={title}>
      <span aria-hidden className={cn('size-2 shrink-0 rounded-full', EOS_STATUS_DOT[status])} />
      {formatDate(date)}
      <span className="sr-only"> ({EOS_STATUS_LABEL[status]})</span>
    </span>
  );
}
