import { Clock, Pencil } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { formatDate, formatDateTime, formatRelativeDays } from '@/lib/format';
import { daysUntil } from '@/lib/inventory';
import { cn } from '@/lib/utils';

export type FollowUpFact = { label: string; value: ReactNode; sub?: ReactNode; danger?: boolean };
export type FollowUpNote = { label: string; text: string };

/** The Target fact: the date, then how far away it is (red once it is past and not done). */
export function targetFact(date: string | null | undefined, done: boolean, empty = 'Not set'): FollowUpFact {
  if (!date) return { label: 'Target', value: <span className="font-normal text-muted-foreground">{empty}</span> };
  const days = daysUntil(date);
  return { label: 'Target', value: formatDate(date), sub: done ? undefined : formatRelativeDays(days), danger: !done && days !== null && days < 0 };
}

/**
 * The follow-up card on an EOS record and a patching finding: title, source and status on
 * top, the key facts as labelled columns, remarks in a tinted block, and who changed it last
 * in a footer strip.
 */
export function FollowUpCard({ title, source, status, actionLabel, onEdit, facts, notes, updatedAt, updatedBy, historyCount }: {
  title: ReactNode;
  source?: string;
  status: ReactNode;
  actionLabel?: string;
  onEdit?: () => void;
  facts: FollowUpFact[];
  notes: FollowUpNote[];
  updatedAt: string | null | undefined;
  updatedBy?: string | null;
  historyCount: number;
}) {
  const shownNotes = notes.filter((n) => n.text?.trim());
  return (
    <article className="overflow-hidden rounded-lg border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pb-3 pt-3.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h3 className="text-[15px] font-semibold leading-tight">{title}</h3>
          {source && <span className="rounded-sm bg-muted px-1.5 py-px text-[11px] text-muted-foreground">{source}</span>}
          {status}
        </div>
        {onEdit && (
          <Button variant="outline" size="xs" onClick={onEdit}>
            <Pencil />
            {actionLabel ?? 'Update'}
          </Button>
        )}
      </header>

      <div className="space-y-4 px-4 pb-4">
        <dl className="flex flex-wrap gap-x-10 gap-y-3 rounded-md border bg-muted/30 px-3.5 py-3">
          {facts.map((f) => (
            <div key={f.label} className="min-w-[8rem] max-w-full">
              <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{f.label}</dt>
              <dd className={cn('mt-0.5 break-words text-sm font-medium text-foreground', f.danger && 'text-sev-critical')}>
                {f.value === null || f.value === undefined || f.value === '' ? <span className="font-normal text-muted-foreground">—</span> : f.value}
              </dd>
              {f.sub && <dd className={cn('text-xs text-muted-foreground', f.danger && 'text-sev-critical')}>{f.sub}</dd>}
            </div>
          ))}
        </dl>

        {shownNotes.map((n) => (
          <div key={n.label}>
            <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{n.label}</div>
            <p className="whitespace-pre-line border-l-2 border-primary/40 pl-3 text-sm leading-relaxed">{n.text}</p>
          </div>
        ))}
      </div>

      <footer className="flex items-center gap-1.5 border-t bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
        <Clock className="size-3.5 shrink-0" aria-hidden />
        <span>
          Updated {formatDateTime(updatedAt)}
          {updatedBy && <> by <span className="text-foreground">{updatedBy}</span></>}
          <span className="mx-1.5">·</span>
          {historyCount} history {historyCount === 1 ? 'entry' : 'entries'}
        </span>
      </footer>
    </article>
  );
}
