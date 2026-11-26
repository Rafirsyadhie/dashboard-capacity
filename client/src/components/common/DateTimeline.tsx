import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface TimelinePoint {
  /** ISO date (YYYY-MM-DD). */
  date: string;
  label: string;
  /** Background class of the marker, e.g. "bg-sev-critical". */
  tone: string;
  /** Drawn as a small square (Today). */
  square?: boolean;
}

/**
 * Dates on one line, spaced by time, with a legend in date order. Used by the "Action timeline"
 * of an EOS record and of a Patching finding (added 2026-11-26).
 */
export function DateTimeline({ points, singleColumn = false }: { points: TimelinePoint[]; /** Legend in one column (a narrow panel). */ singleColumn?: boolean }) {
  if (points.length < 2) return null;
  const times = points.map((p) => new Date(p.date).getTime());
  const min = Math.min(...times);
  const span = Math.max(1, Math.max(...times) - min);
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div>
      <div className="relative mx-2 h-10">
        <div className="absolute inset-x-0 top-4 h-px bg-border" />
        {points.map((p, i) => (
          <div key={i} className="absolute top-[11px] -translate-x-1/2" style={{ left: `${((new Date(p.date).getTime() - min) / span) * 100}%` }} title={`${p.label}: ${formatDate(p.date)}`}>
            <div className={cn('size-2.5 rounded-full ring-2 ring-card', p.tone, p.square && 'size-3 rounded-sm')} />
          </div>
        ))}
      </div>
      <ol className={cn('grid gap-x-6 gap-y-1 text-xs', !singleColumn && 'sm:grid-cols-2')}>
        {sorted.map((p, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className={cn('size-2 shrink-0 rounded-full', p.tone, p.square && 'rounded-[2px]')} />
            <span className="text-muted-foreground">{p.label}</span>
            <span className="num ml-auto font-medium">{formatDate(p.date)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
