/**
 * Minimal SVG charts for PDF reports (rendered by pdfmake via svg-to-pdfkit).
 * Same conventions as the dashboard: fixed category hues, thin bars with a
 * surface gap, hairline grid, text in neutral ink.
 */

export const CAT_COLORS: Record<string, string> = { OS: '#2f5d9e', DB: '#0a8f7f', HW: '#b26a1c' };
const INK = '#5a6a7f';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');


/** Same sequential ramp as the dashboard heatmap (client/src/components/dashboard/charts.tsx HEAT_RAMP). */
export const HEAT_RAMP = ['#9fb5d5', '#7d9ac4', '#5e80b4', '#4468a1', '#2f5289', '#1d3d6e'];
const CAT_LABEL: Record<string, string> = { OS: 'Operating system', DB: 'Database', HW: 'Hardware' };

/**
 * Month × category heatmap, laid out like the dashboard's: one column per month, one row per
 * category, the count in each cell ("·" for none) and a row total. `max` sets the colour scale so
 * two heatmaps can share it.
 */
export function monthHeatmapSvg(opts: { months: { key: string; label: string; current?: boolean }[]; rows: string[]; value: (row: string, month: string) => number; max: number; width?: number }): string {
  const width = opts.width ?? 786;
  const labelW = 92;
  const totalW = 44;
  const gap = 2;
  const headH = 14;
  const rowH = 20;
  const cellW = (width - labelW - totalW - gap * opts.months.length) / opts.months.length;
  const height = headH + opts.rows.length * (rowH + gap);
  const step = (v: number) => Math.min(HEAT_RAMP.length - 1, Math.floor((v / Math.max(1, opts.max)) * HEAT_RAMP.length - 1e-9));
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
  opts.months.forEach((m, i) => {
    const x = labelW + i * (cellW + gap) + cellW / 2;
    out += `<text x="${x.toFixed(1)}" y="9" font-size="7" fill="${m.current ? '#13213a' : INK}" text-anchor="middle"${m.current ? ' font-weight="bold"' : ''}>${esc(m.label)}</text>`;
  });
  out += `<text x="${width - totalW / 2}" y="9" font-size="7" fill="${INK}" text-anchor="middle">Total</text>`;
  opts.rows.forEach((r, ri) => {
    const y = headH + ri * (rowH + gap);
    out += `<rect x="0" y="${y + rowH / 2 - 3}" width="6" height="6" fill="${CAT_COLORS[r] ?? INK}"/>`;
    out += `<text x="10" y="${y + rowH / 2 + 2.5}" font-size="7.5" fill="#13213a">${esc(CAT_LABEL[r] ?? r)}</text>`;
    let total = 0;
    opts.months.forEach((m, i) => {
      const v = opts.value(r, m.key);
      total += v;
      const x = labelW + i * (cellW + gap);
      const fill = v > 0 ? HEAT_RAMP[step(v)] : '#f1f4f8';
      const color = v === 0 ? '#a7b3c2' : step(v) >= 2 ? '#ffffff' : '#13213a';
      out += `<rect x="${x.toFixed(1)}" y="${y}" width="${cellW.toFixed(1)}" height="${rowH}" rx="2.5" fill="${fill}"/>`;
      out += `<text x="${(x + cellW / 2).toFixed(1)}" y="${y + rowH / 2 + 2.6}" font-size="7.5" fill="${color}" text-anchor="middle"${v > 0 ? ' font-weight="bold"' : ''}>${v > 0 ? v.toLocaleString('en-US') : '·'}</text>`;
    });
    out += `<text x="${width - totalW / 2}" y="${y + rowH / 2 + 2.6}" font-size="7.5" fill="#13213a" text-anchor="middle" font-weight="bold">${total.toLocaleString('en-US')}</text>`;
  });
  return `${out}</svg>`;
}

/** Horizontal bars stacked by category (OS / DB / HW) with the total at the end, for the top-5 lists. */
export function stackedBarsHSvg(rows: { label: string; values: Record<string, number> }[], series: string[], width = 380, rowH = 18): string {
  const labelW = 128;
  const height = rows.length * rowH + 4;
  const totals = rows.map((r) => series.reduce((s, k) => s + (r.values[k] ?? 0), 0));
  const max = Math.max(1, ...totals);
  const plotW = width - labelW - 30;
  const clip = (s: string) => (s.length > 26 ? `${s.slice(0, 25)}…` : s);
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
  rows.forEach((r, i) => {
    const y = 2 + i * rowH;
    out += `<text x="${labelW - 6}" y="${y + rowH / 2 + 2.5}" font-size="7.5" fill="#13213a" text-anchor="end">${esc(clip(r.label))}</text>`;
    let x = labelW;
    for (const k of series) {
      const v = r.values[k] ?? 0;
      if (v <= 0) continue;
      const w = (v / max) * plotW;
      out += `<rect x="${x.toFixed(1)}" y="${y + 4}" width="${Math.max(0.8, w - 1).toFixed(1)}" height="${rowH - 8}" fill="${CAT_COLORS[k] ?? INK}"/>`;
      x += w;
    }
    out += `<text x="${(x + 4).toFixed(1)}" y="${y + rowH / 2 + 2.5}" font-size="7.5" fill="${INK}">${totals[i].toLocaleString('en-US')}</text>`;
  });
  return `${out}</svg>`;
}
