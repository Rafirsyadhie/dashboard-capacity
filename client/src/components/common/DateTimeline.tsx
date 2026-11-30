import { useLayoutEffect, useRef, useState } from 'react';
import { formatDate, MONTHS } from '@/lib/format';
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

interface Tick {
  time: number;
  label: string;
}

const DAY = 86_400_000;
/** Rough width of one character of the 11px scale labels, to keep labels from running together. */
const CHAR_PX = 6.4;
const LABEL_GAP_PX = 10;

/**
 * Time-scale ticks between min and max (UTC ms): monthly up to ~9 months, quarterly up to ~3
 * years, yearly beyond that, so the line reads like a number line. Month labels carry the year
 * only on the first tick and on January.
 */
function scaleTicks(min: number, max: number): Tick[] {
  const days = (max - min) / DAY;
  const start = new Date(min);
  let y = start.getUTCFullYear();
  let m = start.getUTCMonth();
  let stepMonths: number;
  let yearly = false;
  if (days <= 270) {
    stepMonths = 1;
  } else if (days <= 1100) {
    stepMonths = 3;
    m = Math.floor(m / 3) * 3;
  } else {
    stepMonths = 12 * Math.max(1, Math.ceil(days / 365 / 8));
    m = 0;
    yearly = true;
  }
  const ticks: Tick[] = [];
  for (;;) {
    const time = Date.UTC(y, m, 1);
    if (time > max) break;
    if (time >= min) {
      const label = yearly ? String(y) : ticks.length === 0 || m === 0 ? `${MONTHS[m]} ${y}` : MONTHS[m];
      ticks.push({ time, label });
    }
    m += stepMonths;
    y += Math.floor(m / 12);
    m %= 12;
  }
  return ticks;
}

/**
 * Dates on one line, spaced by time, with a time scale under the line and a legend in date order.
 * Used by the "Action timeline" of an EOS record and of a Patching finding (added 2026-11-26).
 */
export function DateTimeline({ points }: { points: TimelinePoint[] }) {
  const lineRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = lineRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (points.length < 2) return null;
  const times = points.map((p) => new Date(p.date).getTime());
  const min = Math.min(...times);
  const max = Math.max(...times);
  const span = Math.max(1, max - min);
  const pct = (t: number) => ((t - min) / span) * 100;
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));

  // Place each label (centred on its tick, kept inside the line at the ends) and skip any that
  // would run into the previous one, so narrow screens show fewer labels instead of overlaps.
  let lastRight = -Infinity;
  const ticks = scaleTicks(min, max).map((t) => {
    const x = (pct(t.time) / 100) * width;
    const w = t.label.length * CHAR_PX;
    const left = Math.min(Math.max(x - w / 2, 0), Math.max(0, width - w));
    const shown = width > 0 && left >= lastRight + LABEL_GAP_PX;
    if (shown) lastRight = left + w;
    return { ...t, x, labelOffset: left - x, shown };
  });

  return (
    <div>
      <div ref={lineRef} className="relative mx-2 mb-3 h-12">
        <div className="absolute inset-x-0 top-4 h-px bg-border" />
        {ticks.map((t) => (
          <div key={t.time} className="absolute top-[13px]" style={{ left: `${pct(t.time)}%` }}>
            <div className="h-[7px] w-px -translate-x-1/2 bg-muted-foreground/40" />
            {t.shown && (
              <span className="num absolute top-3 whitespace-nowrap text-[11px] text-muted-foreground" style={{ left: t.labelOffset }}>
                {t.label}
              </span>
            )}
          </div>
        ))}
        {points.map((p, i) => (
          <div key={i} className="absolute top-[11px] -translate-x-1/2" style={{ left: `${pct(times[i])}%` }} title={`${p.label}: ${formatDate(p.date)}`}>
            <div className={cn('size-2.5 rounded-full ring-2 ring-card', p.tone, p.square && 'size-3 rounded-sm')} />
          </div>
        ))}
      </div>
      <ol className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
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
