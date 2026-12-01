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
  /** Null for a minor tick (a short mark with no label). */
  label: string | null;
  /** Start of a month on a day scale, or of a year on a month scale: drawn taller, label a little stronger. */
  boundary: boolean;
}

const DAY = 86_400_000;
/** Rough width of one character of the 11px scale labels, to keep labels from running together. */
const CHAR_PX = 6.4;
const LABEL_GAP_PX = 10;
/** Minor ticks closer together than this are left out. */
const MINOR_MIN_PX = 10;

/** The scale levels, finest first. Day levels mark days of the month; the rest step in months. */
type Level = { days: number[] } | { months: number };
const DAY_LEVELS: { days: number[]; spanDays: number }[] = [
  { days: Array.from({ length: 31 }, (_, i) => i + 1), spanDays: 1 },
  { days: [1, 4, 7, 10, 13, 16, 19, 22, 25, 28], spanDays: 3 },
  { days: [1, 8, 15, 22], spanDays: 7 },
  { days: [1, 15], spanDays: 15 },
];
const MONTH_STEPS = [1, 2, 3, 6, 12, 24, 60, 120];
/** Indexes (into DAY_LEVELS followed by MONTH_STEPS) usable as minor ticks: day, week, month, quarter, year. */
const MINOR_LEVELS = [0, 2, 4, 6, 8];

function dayTicks(min: number, max: number, days: number[], labelled: boolean, out: Tick[]) {
  const start = new Date(min);
  for (let t = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()); t <= max; t += DAY) {
    if (t < min) continue;
    const dt = new Date(t);
    const d = dt.getUTCDate();
    if (!days.includes(d)) continue;
    const m = dt.getUTCMonth();
    const y = dt.getUTCFullYear();
    let label: string | null = null;
    if (labelled) {
      // The 1st carries the month (and the year on the first label and in January).
      const first = !out.some((t) => t.label);
      label = d === 1 ? (first || m === 0 ? `${MONTHS[m]} ${y}` : MONTHS[m]) : first ? `${d} ${MONTHS[m]} ${y}` : `${d} ${MONTHS[m]}`;
    }
    out.push({ time: t, label, boundary: d === 1 });
  }
}

function monthTicks(min: number, max: number, step: number, labelled: boolean, out: Tick[]) {
  const start = new Date(min);
  let y = start.getUTCFullYear();
  let m = step >= 12 ? 0 : Math.floor(start.getUTCMonth() / step) * step;
  for (;;) {
    const time = Date.UTC(y, m, 1);
    if (time > max) break;
    if (time >= min && (step < 12 || y % (step / 12) === 0)) {
      let label: string | null = null;
      if (labelled) {
        const first = !out.some((t) => t.label);
        label = step >= 12 ? String(y) : first || m === 0 ? `${MONTHS[m]} ${y}` : MONTHS[m];
      }
      out.push({ time, label, boundary: step < 12 && m === 0 });
    }
    m += step;
    y += Math.floor(m / 12);
    m %= 12;
  }
}

/**
 * Time-scale ticks between min and max (UTC ms), as detailed as the width allows: the finest
 * level whose labels fit (every day, every 3 days, weekly, twice a month, monthly, every 2, 3 or
 * 6 months, yearly) is labelled, and the next finer level that still has room is drawn as minor
 * ticks between the labels. Day labels read "8 Jun", the 1st shows the month name; the year is
 * on the first label and on January.
 */
function scaleTicks(min: number, max: number, width: number): Tick[] {
  if (width <= 0) return [];
  const pxPerDay = (width * DAY) / Math.max(DAY, max - min);
  const levels: { level: Level; spacePx: number; chars: number }[] = [
    ...DAY_LEVELS.map((l) => ({ level: { days: l.days }, spacePx: pxPerDay * l.spanDays, chars: 6 })),
    ...MONTH_STEPS.map((s) => ({ level: { months: s }, spacePx: pxPerDay * 30.44 * s, chars: s >= 12 ? 4 : 3 })),
  ];
  let major = levels.findIndex((l) => l.spacePx >= l.chars * CHAR_PX + LABEL_GAP_PX);
  if (major === -1) major = levels.length - 1;
  // Minor ticks: the finest of day / week / month / quarter / year that is finer than the labels
  // and still leaves room between marks.
  const minor = MINOR_LEVELS.find((i) => i < major && levels[i].spacePx >= MINOR_MIN_PX);

  const fill = (level: Level, labelled: boolean, out: Tick[]) =>
    'days' in level ? dayTicks(min, max, level.days, labelled, out) : monthTicks(min, max, level.months, labelled, out);
  const ticks: Tick[] = [];
  fill(levels[major].level, true, ticks);
  if (minor !== undefined) {
    const minorTicks: Tick[] = [];
    fill(levels[minor].level, false, minorTicks);
    const taken = new Set(ticks.map((t) => t.time));
    for (const t of minorTicks) if (!taken.has(t.time)) ticks.push(t);
  }
  return ticks.sort((a, b) => a.time - b.time);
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
  const ticks = scaleTicks(min, max, width).map((t) => {
    const x = (pct(t.time) / 100) * width;
    if (!t.label) return { ...t, x, labelOffset: 0, shown: false };
    const w = t.label.length * CHAR_PX;
    const left = Math.min(Math.max(x - w / 2, 0), Math.max(0, width - w));
    const shown = left >= lastRight + LABEL_GAP_PX;
    if (shown) lastRight = left + w;
    return { ...t, x, labelOffset: left - x, shown };
  });

  return (
    <div>
      <div ref={lineRef} className="relative mx-2 mb-3 h-12">
        <div className="absolute inset-x-0 top-4 h-px bg-border" />
        {ticks.map((t) => (
          <div key={t.time} className="absolute top-[13px]" style={{ left: `${pct(t.time)}%` }}>
            <div
              className={cn(
                'w-px -translate-x-1/2',
                !t.label ? 'mt-[3px] h-1 bg-muted-foreground/30' : t.boundary ? 'h-[7px] bg-muted-foreground/55' : 'mt-0.5 h-[5px] bg-muted-foreground/45',
              )}
            />
            {t.shown && (
              <span
                className={cn('num absolute top-3 whitespace-nowrap text-[11px]', t.boundary ? 'font-medium text-foreground/70' : 'text-muted-foreground')}
                style={{ left: t.labelOffset }}
              >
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
