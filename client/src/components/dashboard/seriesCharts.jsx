import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { SURFACE } from './charts';

/*
 * Bar charts for any set of series (the EOS charts are fixed to OS / DB / HW). Same conventions as
 * charts.jsx: bars ≤ 24px, 4px rounded data end, 2px surface gap between stacked segments,
 * hairline gridlines on one axis, text in text tokens. Used by the Patching dashboard.
 */

const GRID = '#e6eaf0';
const AXIS_TEXT = '#5a6a7f';
const fmt = (n) => n.toLocaleString('en-US');

const flatten = (rows, series) =>
  rows.map((r) => ({ ...r, ...Object.fromEntries(series.map((s) => [s.key, r.values[s.key] ?? 0])), total: series.reduce((t, s) => t + (r.values[s.key] ?? 0), 0) }));

export function SeriesLegend({ series }) {
  if (series.length < 2) return null;
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legend">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: s.color }} aria-hidden />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

/** Table twin of a series chart. */
export function seriesTable(rows, firstColumn, series) {
  return {
    columns: [firstColumn, ...series.map((s) => s.label), ...(series.length > 1 ? ['Total'] : [])],
    rows: flatten(rows, series).map((r) => [r.label, ...series.map((s) => r[s.key]), ...(series.length > 1 ? [r.total] : [])]),
  };
}

function SeriesTooltip({ active, payload, series }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="min-w-36 rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-medium text-foreground">{row.tooltipLabel ?? row.label}</div>
      <ul className="space-y-0.5">
        {series.map((s) => (
          <li key={s.key} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-[2px]" style={{ background: series.length === 1 ? (row.color ?? s.color) : s.color }} />
              {s.label}
            </span>
            <span className="num font-medium text-foreground">{fmt(row[s.key])}</span>
          </li>
        ))}
      </ul>
      {series.length > 1 && (
        <div className="mt-1 flex justify-between border-t pt-1 font-medium">
          <span>Total</span>
          <span className="num">{fmt(row.total)}</span>
        </div>
      )}
    </div>
  );
}

/** Stacked segment: rounded only on the data end of the last non-zero segment. */
function makeSegment(series, horizontal, clickable) {
  return function Segment(props) {
    const { x = 0, y = 0, width = 0, height = 0, fill, payload, dataKey } = props;
    if (!payload || width <= 0 || height <= 0) return <g />;
    const top = [...series].reverse().find((s) => payload[s.key] > 0)?.key;
    const r = dataKey === top ? Math.min(4, horizontal ? width / 2 : height / 2) : 0;
    const d = horizontal
      ? `M${x},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${y + height - r} Q${x + width},${y + height} ${x + width - r},${y + height} H${x} Z`
      : `M${x},${y + height} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${y + height} Z`;
    return <path d={d} fill={fill} stroke={SURFACE} strokeWidth={dataKey === series[0].key ? 0 : 2} paintOrder="stroke" style={{ cursor: clickable ? 'pointer' : 'default' }} />;
  };
}

/** Horizontal bars (stacked when there are several series), labelled with the row total. */
export function SeriesBarsH({ rows, series, onSelect, labelWidth = 120 }) {
  const data = flatten(rows, series);
  const height = Math.max(96, rows.length * 34 + 28);
  const Segment = makeSegment(series, true, !!onSelect);
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 40, bottom: 4, left: 4 }} barCategoryGap="30%">
          <CartesianGrid horizontal={false} stroke={GRID} strokeWidth={1} />
          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: AXIS_TEXT }} tickFormatter={(v) => fmt(v)} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="label"
            width={labelWidth}
            // One line per label (Recharts would wrap long ones), cut with an ellipsis; the full text is in the tooltip and the table.
            tick={(p) => {
              const v = String(p.payload?.value ?? '');
              const max = Math.floor(labelWidth / 6.6);
              return (
                <text x={Number(p.x)} y={Number(p.y)} dy={4} textAnchor="end" fontSize={12} fill="#13213a">
                  {v.length > max ? `${v.slice(0, max - 1)}…` : v}
                </text>
              );
            }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip cursor={{ fill: '#f1f4f8' }} content={(p) => <SeriesTooltip active={p.active} payload={p.payload} series={series} />} />
          {series.map((s, i) => (
            <Bar key={s.key} dataKey={s.key} stackId="s" fill={s.color} maxBarSize={24} shape={Segment} isAnimationActive={false} onClick={(d) => d.payload && onSelect?.(d.payload)}>
              {series.length === 1 && data.map((r) => <Cell key={r.key} fill={r.color ?? s.color} />)}
              {i === series.length - 1 && <LabelList dataKey="total" position="right" offset={6} fontSize={11} fill={AXIS_TEXT} formatter={(v) => fmt(Number(v))} />}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Vertical columns (stacked when there are several series), for months on the x axis. */
export function SeriesColumns({ rows, series, height = 220, highlightKey }) {
  const data = flatten(rows, series);
  const Segment = makeSegment(series, false, false);
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke={GRID} strokeWidth={1} />
          <XAxis
            dataKey="label"
            tick={(p) => {
              const v = String(p.payload?.value ?? '');
              const on = data.find((r) => r.label === v)?.key === highlightKey;
              return (
                <text x={Number(p.x)} y={Number(p.y ?? 0) + 12} textAnchor="middle" fontSize={11} fill={on ? '#13213a' : AXIS_TEXT} fontWeight={on ? 600 : 400}>
                  {v}
                </text>
              );
            }}
            axisLine={{ stroke: GRID }}
            tickLine={false}
            interval={0}
          />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: AXIS_TEXT }} tickFormatter={(v) => fmt(v)} axisLine={false} tickLine={false} width={44} />
          <Tooltip cursor={{ fill: '#f1f4f8' }} content={(p) => <SeriesTooltip active={p.active} payload={p.payload} series={series} />} />
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} stackId="s" fill={s.color} maxBarSize={24} shape={Segment} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
