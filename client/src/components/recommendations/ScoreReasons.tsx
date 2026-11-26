import type { ReactNode } from 'react';
import { PriorityBadge } from '@/components/common/badges';
import type { Priority } from '@/lib/format';

/**
 * "Why this priority" on both Recommendations tabs: a plain list (no box or table, the project
 * owner 2026-11-26) with the points in a narrow column on the left, so they stay next to their
 * reason, and the total score underneath.
 */
export function ScoreReasons({ intro, reasons, score, priority }: { intro?: ReactNode; reasons: { label: string; points: number | null }[]; score: number | null; priority: Priority | null }) {
  return (
    <div className="text-sm">
      {intro && <p className="mb-2 text-xs text-muted-foreground">{intro}</p>}
      <ul className="space-y-1.5">
        {reasons.map((r, i) => (
          <li key={`${i}-${r.label}`} className="flex gap-3">
            <span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-muted-foreground/45" />
            <span className="num -ml-1 w-8 shrink-0 text-right text-muted-foreground">{r.points === null ? '' : `${r.points > 0 ? '+' : ''}${r.points}`}</span>
            <span className="leading-5">{r.label}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2.5 flex items-center gap-3">
        <span aria-hidden className="size-1.5 shrink-0" />
        <span className="num -ml-1 w-8 shrink-0 text-right font-semibold">{score ?? '—'}</span>
        <span className="flex items-center gap-2 font-medium">
          Score
          <PriorityBadge priority={priority} />
        </span>
      </p>
    </div>
  );
}
