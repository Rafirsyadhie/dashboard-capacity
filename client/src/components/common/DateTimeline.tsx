import { useLayoutEffect, useRef, useState } from 'react';
import { daysUntil } from '@/lib/inventory';
import { formatDate, formatRelativeDays, MONTHS } from '@/lib/format';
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
  /** First tick of a year: label drawn a little stronger. */
  yearStart: boolean;
}

const DAY = 86_400_000;
const MONTH_DAYS = 30.44;
/** Rough width of one character of the 11px labels, to keep labels from running together. */
const CHAR_PX = 6.4;
const LABEL_GAP_PX = 10;
/** Minor ticks closer than this are left out. */
const MINOR_MIN_PX = 6;
/** Height of one row of point labels above the line (name + date). */
const CALLOUT_ROW_PX = 30;
const CALLOUT_GAP_PX = 8;

const fits = (spacePx: number, chars: number) => spacePx >= chars * CHAR_PX + LABEL_GAP_PX;

/**
 * Ticks between min and max (UTC ms), as fine as the width allows: days with weekly labels
 * (1, 8, 15, 22) on short ranges, then months labelled every 1, 3, 6 or 12 months, with every
 * month (or quarter) still marked by a short minor tick. Labels carry the year on the first
 * labelled tick and at each new year.
 */
function buildTicks(min: number, max: number, width: number): Tick[] {
  if (width <= 0) return [];
  const pxPerDay = (width * DAY) / Math.max(DAY, max - min);
  const ticks: Tick[] = [];
  let labelled = 0;

  if (fits(pxPerDay * 7, 6)) {
    const minorDaily = pxPerDay >= MINOR_MIN_PX;
    const start = new Date(min);
    for (let t = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()); t <= max; t += DAY) {
      if (t < min) continue;
      const dt = new Date(t);
      const d = dt.getUTCDate();
      const m = dt.getUTCMonth();
      const isLabel = d === 1 || d === 8 || d === 15 || d === 22;
      if (!isLabel && !minorDaily) continue;
      const yearStart = d === 1 && m === 0;
      const label = isLabel ? (labelled === 0 || yearStart ? `${d} ${MONTHS[m]} ${dt.getUTCFullYear()}` : `${d} ${MONTHS[m]}`) : null;
      if (isLabel) labelled++;
      ticks.push({ time: t, label, yearStart });
    }
    return ticks;
  }

  const monthPx = pxPerDay * MONTH_DAYS;
  let step = [1, 3, 6, 12].find((s) => fits(monthPx * s, s < 12 ? 8 : 4));
  if (!step) {
    const years = [2, 5, 10, 20, 50].find((n) => fits(monthPx * 12 * n, 4)) ?? 100;
    step = years * 12;
  }
  const minor = monthPx >= MINOR_MIN_PX ? 1 : monthPx * 3 >= MINOR_MIN_PX ? 3 : 12;
  const start = new Date(min);
  let y = start.getUTCFullYear();
  let m = Math.floor(start.getUTCMonth() / minor) * minor;
  for (;;) {
    const time = Date.UTC(y, m, 1);
    if (time > max) break;
    if (time >= min) {
      const isLabel = step >= 12 ? m === 0 && y % (step / 12) === 0 : m % step === 0;
      let label: string | null = null;
      if (isLabel) {
        label = step >= 12 ? String(y) : labelled === 0 || m === 0 ? `${MONTHS[m]} ${y}` : MONTHS[m];
        labelled++;
      }
      ticks.push({ time, label, yearStart: m === 0 });
    }
    // Every month labelled and room to spare: also mark the weeks (8th, 15th, 22nd).
    if (step === 1 && pxPerDay * 7 >= MINOR_MIN_PX * 2) {
      for (const d of [8, 15, 22]) {
        const t = Date.UTC(y, m, d);
        if (t >= min && t <= max) ticks.push({ time: t, label: null, yearStart: false });
      }
    }
    m += minor;
    y += Math.floor(m / 12);
    m %= 12;
  }
  return ticks.sort((a, b) => a.time - b.time);
}

/**
 * Dates on one line, spaced by time. Each point is named above the line (rows stack when names
 * would collide), the part of the line before today is drawn darker, a time scale runs under it,
 * and a legend in date order adds how far each date is from today.
 * Used by the "Action timeline" of an EOS record and of a Patching finding (added 2026-11-26,
 * labels and finer scale 2026-12-01).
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
  const order = points.map((_, i) => i).sort((a, b) => times[a] - times[b] || points[a].label.localeCompare(points[b].label));

  // Point names: centred over the marker, kept inside the line at the ends, and moved up a row
  // when they would run into a name already placed. A row is only taken if the name's connector
  // does not cross a name below it and the name does not cover a connector from above; when no
  // row allows that (two dates very close together), the first row without overlap is used.
  const placed: { row: number; left: number; right: number; x: number }[] = [];
  const callouts = order.map((i) => {
    const p = points[i];
    const x = (pct(times[i]) / 100) * width;
    const w = Math.max(p.label.length, formatDate(p.date).length) * CHAR_PX + 4;
    const natural = x - w / 2;
    const left = Math.min(Math.max(natural, 0), Math.max(0, width - w));
    const right = left + w;
    const free = (r: number) => placed.every((q) => q.row !== r || left >= q.right + LABEL_GAP_PX || right + LABEL_GAP_PX <= q.left);
    const clean = (r: number) =>
      placed.every((q) => (q.row < r ? x < q.left - 2 || x > q.right + 2 : q.row > r ? q.x < left - 2 || q.x > right + 2 : true));
    const maxRow = placed.length;
    let row = -1;
    for (let r = 0; r <= maxRow && row === -1; r++) if (free(r) && clean(r)) row = r;
    if (row === -1) for (let r = 0; r <= maxRow && row === -1; r++) if (free(r)) row = r;
    placed.push({ row, left, right, x });
    const align = left > natural + 0.5 ? 'text-left' : left < natural - 0.5 ? 'text-right' : 'text-center';
    return { i, x, w, left, row, align };
  });
  const rows = Math.max(1, ...placed.map((q) => q.row + 1));
  const lineY = rows * CALLOUT_ROW_PX + CALLOUT_GAP_PX;

  // Scale labels: centred on their tick, kept inside the line, skipped when they would overlap.
  let lastRight = -Infinity;
  const ticks = buildTicks(min, max, width).map((t) => {
    const x = (pct(t.time) / 100) * width;
    if (!t.label) return { ...t, x, labelOffset: 0, shown: false };
    const w = t.label.length * CHAR_PX;
    const left = Math.min(Math.max(x - w / 2, 0), Math.max(0, width - w));
    const shown = left >= lastRight + LABEL_GAP_PX;
    if (shown) lastRight = left + w;
    return { ...t, x, labelOffset: left - x, shown };
  });

  const todayIso = new Date().toISOString().slice(0, 10);
  const todayTime = new Date(todayIso).getTime();
  const elapsedPct = todayTime <= min ? 0 : todayTime >= max ? 100 : pct(todayTime);

  return (
    <div>
      <div ref={lineRef} aria-hidden className="relative mx-2 mb-4" style={{ height: lineY + 34 }}>
        {callouts.map((c) => {
          const p = points[c.i];
          const top = (rows - 1 - c.row) * CALLOUT_ROW_PX;
          return (
            <div key={c.i}>
              <div className={cn('absolute z-10 whitespace-nowrap bg-card text-[11px] leading-[13px]', c.align)} style={{ left: c.left, top, width: c.w }}>
                <div className="font-medium text-foreground">{p.label}</div>
                <div className="num text-muted-foreground">{formatDate(p.date)}</div>
              </div>
              <div className="absolute w-px -translate-x-1/2 bg-border" style={{ left: c.x, top: top + 28, height: lineY - top - 28 - 5 }} />
            </div>
          );
        })}

        <div className="absolute inset-x-0 h-px bg-border" style={{ top: lineY }} />
        {elapsedPct > 0 && <div className="absolute left-0 h-[2px] -translate-y-[0.5px] rounded-full bg-muted-foreground/45" style={{ top: lineY, width: `${elapsedPct}%` }} />}

        {ticks.map((t) => (
          <div key={t.time} className="absolute" style={{ left: `${pct(t.time)}%`, top: lineY + 2 }}>
            <div className={cn('w-px -translate-x-1/2', t.label ? 'h-[7px] bg-muted-foreground/45' : 'h-1 bg-muted-foreground/25')} />
            {t.shown && (
              <span
                className={cn('num absolute top-2.5 whitespace-nowrap text-[11px]', t.yearStart ? 'font-medium text-foreground/75' : 'text-muted-foreground')}
                style={{ left: t.labelOffset }}
              >
                {t.label}
              </span>
            )}
          </div>
        ))}

        {points.map((p, i) => (
          <div key={i} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${pct(times[i])}%`, top: lineY + 0.5 }} title={`${p.label}: ${formatDate(p.date)}`}>
            <div className={cn('size-2.5 rounded-full ring-2 ring-card', p.tone, p.square && 'size-3 rounded-sm')} />
          </div>
        ))}
      </div>

      <ol className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
        {order.map((i) => {
          const p = points[i];
          const isToday = p.date === todayIso && p.square;
          return (
            <li key={i} className="flex items-center gap-2">
              <span className={cn('size-2 shrink-0 rounded-full', p.tone, p.square && 'rounded-[2px]')} />
              <span className="text-muted-foreground">{p.label}</span>
              <span className="num ml-auto font-medium">{formatDate(p.date)}</span>
              <span className="num w-24 shrink-0 text-right text-muted-foreground">{isToday ? '' : formatRelativeDays(daysUntil(p.date))}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
