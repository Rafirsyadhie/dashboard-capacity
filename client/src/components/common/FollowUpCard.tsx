import { Pencil } from 'lucide-react';
import type { ReactNode } from 'react';
import { DefinitionList, type DefinitionItem } from '@/components/common/states';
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
 * top, then the facts and remarks as "Label : Value" rows (as the detail panels), and who
 * changed it last underneath.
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
  const items: DefinitionItem[] = [
    ...facts.map((f) => ({
      label: f.label,
      value:
        f.value === null || f.value === undefined || f.value === '' ? null : (
          <span className={cn(f.danger && 'text-sev-critical')}>
            {f.value}
            {f.sub && <span className={cn('ml-2 text-xs font-normal', f.danger ? 'text-sev-critical' : 'text-muted-foreground')}>({f.sub})</span>}
          </span>
        ),
    })),
    ...notes.filter((n) => n.text?.trim()).map((n) => ({ label: n.label, value: <span className="whitespace-pre-line">{n.text}</span> })),
  ];
  return (
    <article className="rounded-lg border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold">{title}</h3>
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
      <div className="px-4 py-2">
        <DefinitionList items={items} />
      </div>
      <footer className="border-t px-4 py-2 text-xs text-muted-foreground">
        Updated {formatDateTime(updatedAt)}
        {updatedBy && <> by <span className="text-foreground">{updatedBy}</span></>}
        <span className="mx-1.5">·</span>
        {historyCount} history {historyCount === 1 ? 'entry' : 'entries'}
      </footer>
    </article>
  );
}
