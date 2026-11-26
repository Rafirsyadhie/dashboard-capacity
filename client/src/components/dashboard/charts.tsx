import { BarChart3, Table2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { cn } from '@/lib/utils';

/*
 * Chart conventions (validated with the dataviz palette checker):
 *  - Category hues, fixed order OS → DB → HW, never cycled or re-ranked.
 *  - Bars ≤ 24px, 4px rounded data end, square at the baseline, 2px surface gap
 *    between stacked segments; hairline solid gridlines on one axis only.
 *  - Text uses text tokens, never the series colour; a legend for ≥ 2 series.
 *  - Every chart has a table view; tooltips enhance but never gate values.
 */

export type Cat = 'OS' | 'DB' | 'HW';
export const CATEGORIES: Cat[] = ['OS', 'DB', 'HW'];
export const CAT_COLOR: Record<Cat, string> = { OS: '#2f5d9e', DB: '#0a8f7f', HW: '#b26a1c' };
export const CAT_NAME: Record<Cat, string> = { OS: 'Operating system', DB: 'Database', HW: 'Hardware' };
/** Sequential single-hue ramp for the heatmap (light end clears the surface at 2:1). */
export const HEAT_RAMP = ['#9fb5d5', '#7d9ac4', '#5e80b4', '#4468a1', '#2f5289', '#1d3d6e'];
export const SURFACE = '#ffffff';
const GRID = '#e6eaf0';
const AXIS_TEXT = '#5a6a7f';

export interface CatRow {
  key: string;
  label: string;
  OS: number;
  DB: number;
  HW: number;
  total: number;
}

const fmt = (n: number) => n.toLocaleString('en-US');

export function CategoryLegend({ categories, className }: { categories: Cat[]; className?: string }) {
  if (categories.length < 2) return null;
  return (
    <ul className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground', className)} aria-label="Legend">
      {categories.map((c) => (
        <li key={c} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: CAT_COLOR[c] }} aria-hidden />
          {CAT_NAME[c]}
        </li>
      ))}
    </ul>
  );
}

/** Panel with a chart/table toggle. Tables are the accessible twin of every chart. */
export function ChartPanel({
  title,
  subtitle,
  legend,
  table,
  children,
  className,
  dimmed,
}: {
  title: string;
  subtitle?: ReactNode;
  legend?: ReactNode;
  table: { columns: string[]; rows: (string | number)[][] };
  children: ReactNode;
  className?: string;
  dimmed?: boolean;
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <section className={cn('flex min-w-0 flex-col rounded-lg border bg-card', className)}>
      {/* Title and view toggle share the first line; the subtitle gets the full width below. */}
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 pt-3.5">
        <h2 className="truncate text-sm font-semibold">{title}</h2>
        <div className="flex shrink-0 rounded-md border p-0.5" role="group" aria-label={`${title} view`}>
          {(['chart', 'table'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              aria-pressed={view === v}
              className={cn(
                'flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                view === v ? 'bg-secondary font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {v === 'chart' ? <BarChart3 className="size-3" /> : <Table2 className="size-3" />}
              {v === 'chart' ? 'Chart' : 'Table'}
            </button>
          ))}
        </div>
        {subtitle && <p className="col-span-2 mt-1 text-xs text-muted-foreground">{subtitle}</p>}
      </header>
      {legend && view === 'chart' && <div className="px-4 pt-2">{legend}</div>}
      {/* Panels in a row share one height; the chart sits centred in the spare space. */}
      <div className={cn('flex flex-1 flex-col px-2 pb-3 pt-2 transition-opacity', view === 'chart' && 'justify-center', dimmed && 'opacity-60')}>
        {view === 'chart' ? (
          children
        ) : (
          <div className="max-h-80 overflow-auto px-2 scrollbar-thin">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card">
                <tr className="border-b text-left text-xs text-muted-foreground">
                  {table.columns.map((c, i) => (
                    <th key={c} className={cn('py-1.5 font-medium', i > 0 && 'text-right')}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r, i) => (
                  <tr key={i} className="border-b last:border-0">
                    {r.map((cell, j) => (
                      <td key={j} className={cn('py-1.5', j > 0 && 'num text-right')}>
                        {typeof cell === 'number' ? fmt(cell) : cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

export function catTable(rows: CatRow[], firstColumn: string, categories: Cat[]) {
  return {
    columns: [firstColumn, ...categories, ...(categories.length > 1 ? ['Total'] : [])],
    rows: rows.map((r) => [r.label, ...categories.map((c) => r[c]), ...(categories.length > 1 ? [r.total] : [])]),
  };
}

interface TooltipState {
  active?: boolean;
  payload?: readonly { payload?: unknown }[];
  label?: unknown;
}

function CatTooltip({ active, payload, label, categories }: TooltipState & { categories: Cat[] }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload as CatRow & { tooltipLabel?: string };
  return (
    <div className="min-w-40 rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-medium text-foreground">{row.tooltipLabel ?? row.label ?? String(label ?? '')}</div>
      <ul className="space-y-0.5">
        {categories.map((c) => (
          <li key={c} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-[2px]" style={{ background: CAT_COLOR[c] }} />
              {CAT_NAME[c]}
            </span>
            <span className="num font-medium text-foreground">{fmt(row[c])}</span>
          </li>
        ))}
      </ul>
      {categories.length > 1 && (
        <div className="mt-1 flex justify-between border-t pt-1 font-medium">
          <span>Total</span>
          <span className="num">{fmt(row.total)}</span>
        </div>
      )}
    </div>
  );
}

interface SegmentShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
  payload?: CatRow;
  dataKey?: string;
}

/** Stacked segment: rounded (4px) only on the data end of the top-most non-zero segment. */
function makeSegment(categories: Cat[], horizontal: boolean) {
  return function Segment(props: unknown) {
    const { x = 0, y = 0, width = 0, height = 0, fill, payload, dataKey } = props as SegmentShapeProps;
    if (!payload || width <= 0 || height <= 0) return <g />;
    const top = [...categories].reverse().find((c) => payload[c] > 0);
    const r = dataKey === top ? Math.min(4, horizontal ? width / 2 : height / 2) : 0;
    let d: string;
    if (horizontal) {
      d = `M${x},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${y + height - r} Q${x + width},${y + height} ${x + width - r},${y + height} H${x} Z`;
    } else {
      d = `M${x},${y + height} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${y + height} Z`;
    }
    return <path d={d} fill={fill} stroke={SURFACE} strokeWidth={dataKey === categories[0] ? 0 : 2} paintOrder="stroke" style={{ cursor: 'pointer' }} />;
  };
}

/** Horizontal bars stacked by category — ranked or ordered categories on the y axis. */
export function StackedBarsH({
  rows,
  categories,
  onSelect,
  labelWidth = 120,
}: {
  rows: CatRow[];
  categories: Cat[];
  onSelect?: (row: CatRow, category: Cat) => void;
  labelWidth?: number;
}) {
  const height = Math.max(120, rows.length * 34 + 28);
  const Segment = makeSegment(categories, true);
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 40, bottom: 4, left: 4 }} barCategoryGap="30%">
          <CartesianGrid horizontal={false} stroke={GRID} strokeWidth={1} />
          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: AXIS_TEXT }} tickFormatter={(v: number) => fmt(v)} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="label"
            width={labelWidth}
            tick={{ fontSize: 12, fill: '#13213a' }}
            tickFormatter={(v: string) => { const max = Math.floor(labelWidth / 6.6); return v.length > max ? `${v.slice(0, max - 1)}…` : v; }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip cursor={{ fill: '#f1f4f8' }} content={(p) => <CatTooltip active={p.active} payload={p.payload as TooltipState['payload']} label={p.label} categories={categories} />} />
          {categories.map((c) => (
            <Bar
              key={c}
              dataKey={c}
              stackId="s"
              fill={CAT_COLOR[c]}
              maxBarSize={24}
              shape={Segment}
              isAnimationActive={false}
              onClick={(d: { payload?: CatRow }) => d.payload && onSelect?.(d.payload, c)}
            >
              {c === categories[categories.length - 1] && (
                <LabelList dataKey="total" position="right" offset={6} fontSize={11} fill={AXIS_TEXT} formatter={(v: unknown) => fmt(Number(v))} />
              )}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Vertical columns stacked by category — for time on the x axis. */
export function StackedColumns({
  rows,
  categories,
  onSelect,
  height = 240,
  highlightKey,
}: {
  rows: CatRow[];
  categories: Cat[];
  onSelect?: (row: CatRow, category: Cat) => void;
  height?: number;
  highlightKey?: string;
}) {
  const Segment = makeSegment(categories, false);
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -8 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke={GRID} strokeWidth={1} />
          <XAxis
            dataKey="label"
            tick={(p: { x?: number | string; y?: number | string; payload?: { value?: unknown } }) => {
              const v = String(p.payload?.value ?? '');
              return (
                <text x={Number(p.x)} y={Number(p.y ?? 0) + 12} textAnchor="middle" fontSize={11} fill={v === highlightKey ? '#13213a' : AXIS_TEXT} fontWeight={v === highlightKey ? 600 : 400}>
                  {v}
                </text>
              );
            }}
            axisLine={{ stroke: GRID }}
            tickLine={false}
            interval={0}
          />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: AXIS_TEXT }} tickFormatter={(v: number) => fmt(v)} axisLine={false} tickLine={false} width={44} />
          <Tooltip cursor={{ fill: '#f1f4f8' }} content={(p) => <CatTooltip active={p.active} payload={p.payload as TooltipState['payload']} label={p.label} categories={categories} />} />
          {categories.map((c) => (
            <Bar key={c} dataKey={c} stackId="s" fill={CAT_COLOR[c]} maxBarSize={24} shape={Segment} isAnimationActive={false} onClick={(d: { payload?: CatRow }) => d.payload && onSelect?.(d.payload, c)} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface HeatRow {
  key: string;
  label: string;
  /** Swatch beside the row label (category or priority colour). */
  color?: string;
}
export interface HeatColumn {
  key: string;
  label: string;
  /** Header above a run of columns, e.g. the year over its months. */
  group?: string;
  /** Emphasised header (the current month). */
  current?: boolean;
}

/** "2027-01" -> month columns grouped by year, the current month emphasised. */
export function monthColumns(months: string[], currentMonth?: string): HeatColumn[] {
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return months.map((m) => ({ key: m, label: names[Number(m.slice(5)) - 1], group: m.slice(0, 4), current: m === currentMonth }));
}

/**
 * Rows × columns heatmap (per month since 2026-11-26). Cells are buttons: click or Enter opens the
 * matching records; empty cells are disabled. `describe` words a cell for its tooltip and screen readers.
 */
export function Heatmap({
  rows,
  columns,
  value,
  onSelect,
  describe,
  compact,
}: {
  rows: HeatRow[];
  columns: HeatColumn[];
  value: (row: string, column: string) => number;
  onSelect: (row: string, column: string) => void;
  describe: (row: HeatRow, column: HeatColumn, value: number) => string;
  /** Narrow cells for many columns (24 months). */
  compact?: boolean;
}) {
  const all = rows.flatMap((r) => columns.map((c) => value(r.key, c.key))).filter((v) => v > 0);
  const max = Math.max(1, ...all);
  const step = (v: number) => Math.min(HEAT_RAMP.length - 1, Math.floor((v / max) * HEAT_RAMP.length - 1e-9));
  const groups: { label: string; span: number }[] = [];
  for (const c of columns) {
    const last = groups[groups.length - 1];
    if (c.group !== undefined && last?.label === c.group) last.span++;
    else groups.push({ label: c.group ?? '', span: 1 });
  }
  /** First column of a group after the first: a wider gap marks the year boundary. */
  const startsGroup = (i: number) => i > 0 && columns[i].group !== columns[i - 1].group;
  return (
    <div className="overflow-x-auto px-2 scrollbar-thin">
      <table className="w-full border-separate border-spacing-[2px] text-xs">
        <thead>
          {groups.some((g) => g.label) && (
            <tr>
              <th />
              {groups.map((g, i) => (
                <th key={`${g.label}-${i}`} scope="colgroup" colSpan={g.span} className={cn('border-b pb-0.5 text-left font-medium text-muted-foreground', i > 0 && 'pl-1.5')}>
                  {g.label}
                </th>
              ))}
            </tr>
          )}
          <tr>
            <th className="w-28" />
            {columns.map((c, i) => (
              <th key={c.key} scope="col" className={cn('pb-1 pt-0.5 text-center font-medium', startsGroup(i) && 'pl-1.5', c.current ? 'text-foreground' : 'text-muted-foreground')}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row" className="pr-2 text-left font-normal text-foreground">
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  {r.color && <span className="size-2 rounded-[2px]" style={{ background: r.color }} />}
                  {r.label}
                </span>
              </th>
              {columns.map((c, i) => {
                const v = value(r.key, c.key);
                const bg = v > 0 ? HEAT_RAMP[step(v)] : undefined;
                const dark = v > 0 && step(v) >= 2;
                const text = describe(r, c, v);
                return (
                  <td key={c.key} className={cn('p-0', startsGroup(i) && 'pl-1.5')}>
                    <button
                      type="button"
                      disabled={v === 0}
                      onClick={() => onSelect(r.key, c.key)}
                      title={text}
                      aria-label={text}
                      className={cn(
                        'num flex w-full items-center justify-center rounded-[4px] font-medium outline-none transition-[filter] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                        compact ? 'h-9 min-w-8' : 'h-10 min-w-11',
                        v === 0 ? 'cursor-default bg-muted/60 text-muted-foreground/60' : 'cursor-pointer hover:brightness-110',
                        dark ? 'text-white' : 'text-[#13213a]',
                      )}
                      style={bg ? { background: bg } : undefined}
                    >
                      {v === 0 ? '·' : fmt(v)}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex items-center justify-end gap-2 text-[11px] text-muted-foreground">
        <span>Fewer</span>
        <span className="flex gap-0.5">
          {HEAT_RAMP.map((c) => (
            <span key={c} className="h-2.5 w-5 rounded-[2px]" style={{ background: c }} />
          ))}
        </span>
        <span>More</span>
      </div>
    </div>
  );
}

export interface Segment {
  key: string;
  label: string;
  value: number;
  color: string;
  /** Text colour inside the block (white or near-black by fill luminance). */
  ink: 'white' | 'dark';
  onSelect?: () => void;
}

/** Tall segmented bar: one whole split into parts, share printed inside when it fits. */
export function SegmentedBar({ segments, total }: { segments: Segment[]; total: number }) {
  const visible = segments.filter((s) => s.value > 0);
  return (
    <div>
      <div className="flex h-7 w-full gap-[2px]" role="img" aria-label={segments.map((s) => `${s.label}: ${s.value}`).join(', ')}>
        {visible.map((s) => {
          const share = total ? s.value / total : 0;
          return (
            <button
              key={s.key}
              type="button"
              onClick={s.onSelect}
              title={`${s.label}: ${fmt(s.value)} (${Math.round(share * 100)}%)`}
              className="flex h-full items-center overflow-hidden rounded-[4px] px-1.5 text-[11px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
              style={{ width: `${share * 100}%`, background: s.color, color: s.ink === 'white' ? '#fff' : '#13213a' }}
            >
              {share >= 0.08 ? `${Math.round(share * 100)}%` : ''}
            </button>
          );
        })}
      </div>
      <ul className="mt-3 space-y-1.5 text-sm">
        {segments.map((s) => (
          <li key={s.key}>
            <button type="button" onClick={s.onSelect} className="flex w-full items-center gap-2 rounded-sm text-left outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50">
              <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} />
              <span className="flex-1 truncate text-muted-foreground">{s.label}</span>
              <span className="num font-medium">{fmt(s.value)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

