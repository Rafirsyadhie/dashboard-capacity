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

/** Year × category heatmap. Cells are buttons: click or Enter opens the matching records. */
export function Heatmap({
  years,
  categories,
  value,
  onSelect,
}: {
  years: number[];
  categories: Cat[];
  value: (year: number, c: Cat) => number;
  onSelect: (year: number, c: Cat) => void;
}) {
  const all = years.flatMap((y) => categories.map((c) => value(y, c))).filter((v) => v > 0);
  const max = Math.max(1, ...all);
  const step = (v: number) => Math.min(HEAT_RAMP.length - 1, Math.floor((v / max) * HEAT_RAMP.length - 1e-9));
  const thisYear = new Date().getFullYear();
  return (
    <div className="overflow-x-auto px-2 scrollbar-thin">
      <table className="w-full border-separate border-spacing-[2px] text-xs">
        <thead>
          <tr>
            <th className="w-28" />
            {years.map((y) => (
              <th key={y} scope="col" className={cn('pb-1 text-center font-medium', y === thisYear ? 'text-foreground' : 'text-muted-foreground')}>
                {y}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {categories.map((c) => (
            <tr key={c}>
              <th scope="row" className="pr-2 text-left font-normal text-foreground">
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="size-2 rounded-[2px]" style={{ background: CAT_COLOR[c] }} />
                  {CAT_NAME[c]}
                </span>
              </th>
              {years.map((y) => {
                const v = value(y, c);
                const bg = v > 0 ? HEAT_RAMP[step(v)] : undefined;
                const dark = v > 0 && step(v) >= 2;
                return (
                  <td key={y} className="p-0">
                    <button
                      type="button"
                      disabled={v === 0}
                      onClick={() => onSelect(y, c)}
                      title={`${CAT_NAME[c]}, EOS in ${y}: ${fmt(v)} record${v === 1 ? '' : 's'}`}
                      aria-label={`${CAT_NAME[c]}, EOS in ${y}: ${v} records`}
                      className={cn(
                        'num flex h-10 w-full min-w-11 items-center justify-center rounded-[4px] font-medium outline-none transition-[filter] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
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

export interface ProgressState {
  key: string;
  label: string;
  color: string;
  ink: 'white' | 'dark';
  /** What the state means, shown in the legend. */
  description: string;
}

export interface ProgressRow {
  key: string;
  label: string;
  values: Record<string, number>;
  /** Opens the records of one state; rows without it (the total) are not clickable. */
  onSelect?: (state: string) => void;
}

/**
 * Mitigation progress: one bar per category (plus the total on top), split into states that
 * cover every record once. A segment of a category bar opens that state on its EOS page.
 */
export function ProgressByCategory({ states, rows, footnote }: { states: ProgressState[]; rows: ProgressRow[]; footnote?: string }) {
  const totals = Object.fromEntries(states.map((st) => [st.key, rows.find((r) => !r.onSelect)?.values[st.key] ?? rows.reduce((n, r) => n + (r.values[st.key] ?? 0), 0)]));
  return (
    <div>
      <div className="space-y-2.5">
        {rows.map((r) => {
          const total = states.reduce((n, st) => n + (r.values[st.key] ?? 0), 0);
          return (
            <div key={r.key} className="flex items-center gap-3">
              <div className={cn('w-[72px] shrink-0 truncate text-xs', r.onSelect ? 'text-muted-foreground' : 'font-medium text-foreground')}>{r.label}</div>
              <div className="flex h-6 min-w-0 flex-1 gap-[2px]" role="img" aria-label={`${r.label}: ${states.map((st) => `${st.label} ${r.values[st.key] ?? 0}`).join(', ')}`}>
                {total === 0 && <div className="h-full w-full rounded-[4px] bg-muted" />}
                {states.map((st) => {
                  const value = r.values[st.key] ?? 0;
                  if (!value) return null;
                  const share = value / total;
                  const style = { width: `${share * 100}%`, background: st.color, color: st.ink === 'white' ? '#fff' : '#13213a' };
                  const title = `${r.label} · ${st.label}: ${fmt(value)} (${Math.round(share * 100)}%)`;
                  const text = share >= 0.12 ? fmt(value) : '';
                  const cls = 'flex h-full items-center justify-center overflow-hidden rounded-[4px] px-1 text-[11px] font-semibold';
                  return r.onSelect ? (
                    <button key={st.key} type="button" title={`${title}. Select to open them.`} onClick={() => r.onSelect!(st.key)} className={cn(cls, 'outline-none transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1')} style={style}>
                      {text}
                    </button>
                  ) : (
                    <div key={st.key} title={title} className={cls} style={style}>
                      {text}
                    </div>
                  );
                })}
              </div>
              <div className="num w-8 shrink-0 text-right text-xs font-medium">{fmt(total)}</div>
            </div>
          );
        })}
      </div>
      <ul className="mt-4 space-y-2 border-t pt-3">
        {states.map((st) => (
          <li key={st.key} className="flex items-start gap-2 text-sm">
            <span className="mt-1 size-2.5 shrink-0 rounded-[3px]" style={{ background: st.color }} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{st.label}</span>
                <span className="num font-medium">{fmt(totals[st.key] ?? 0)}</span>
              </div>
              <p className="text-xs leading-snug text-muted-foreground">{st.description}</p>
            </div>
          </li>
        ))}
      </ul>
      {footnote && <p className="mt-3 text-xs text-muted-foreground">{footnote}</p>}
    </div>
  );
}
