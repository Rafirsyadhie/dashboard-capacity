import type { ReactNode } from 'react';
import { PriorityBadge } from '@/components/common/badges';
import type { Priority } from '@/lib/format';

/**
 * "Why this priority" on the Recommendations tabs and the record / finding pages: a plain list
 * (no box or table, the project owner 2026-11-26) with the points in a narrow column on the
 * left, so they stay next to their reason. The total score and priority sit on the heading
 * line, on the right (2026-12-01), not under the list.
 */
export function ScoreReasons({ intro, reasons, score, priority, empty }: {
  intro?: ReactNode;
  reasons: { label: string; points: number | null }[];
  score: number | null;
  priority: Priority | null;
  empty?: ReactNode;
}) {
  return (
    <div className="text-sm">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3 className="text-xs font-semibold text-muted-foreground">Why this priority</h3>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          Score
          <span className="num text-sm font-semibold text-foreground">{score ?? '—'}</span>
          <PriorityBadge priority={priority} />
        </span>
      </div>
      {intro && <p className="mb-2 text-xs text-muted-foreground">{intro}</p>}
      {reasons.length === 0 && empty ? (
        <p className="text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-1.5">
          {reasons.map((r, i) => (
            <li key={`${i}-${r.label}`} className="flex gap-3">
              <span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-muted-foreground/45" />
              <span className="num -ml-1 w-8 shrink-0 text-right text-muted-foreground">{r.points === null ? '' : `${r.points > 0 ? '+' : ''}${r.points}`}</span>
              <span className="leading-5">{r.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
