/**
 * Minimal SVG charts for PDF reports (rendered by pdfmake via svg-to-pdfkit).
 * Same conventions as the dashboard: fixed category hues, thin bars with a
 * surface gap, hairline grid, text in neutral ink.
 */

export const CAT_COLORS: Record<string, string> = { OS: '#2f5d9e', DB: '#0a8f7f', HW: '#b26a1c' };
const INK = '#5a6a7f';
const GRID = '#e6eaf0';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function niceMax(v: number): number {
  if (v <= 5) return 5;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

export function stackedColumnsSvg(rows: { label: string; values: Record<string, number> }[], series: string[], width = 380, height = 170): string {
  const padL = 28;
  const padB = 18;
  const padT = 14;
  const plotW = width - padL - 6;
  const plotH = height - padB - padT;
  const max = niceMax(Math.max(1, ...rows.map((r) => series.reduce((s, k) => s + (r.values[k] ?? 0), 0))));
  const band = plotW / Math.max(1, rows.length);
  const barW = Math.min(18, band * 0.62);
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
  for (let i = 0; i <= 4; i++) {
    const y = padT + plotH - (plotH * i) / 4;
    out += `<line x1="${padL}" y1="${y}" x2="${width - 6}" y2="${y}" stroke="${GRID}" stroke-width="0.6"/>`;
    out += `<text x="${padL - 4}" y="${y + 2.5}" font-size="6.5" fill="${INK}" text-anchor="end">${Math.round((max * i) / 4)}</text>`;
  }
  // Legend inside the chart (PDF fonts lack a square glyph).
  if (series.length > 1) {
    let lx = width - 6;
    for (const k of [...series].reverse()) {
      lx -= 26;
      out += `<rect x="${lx}" y="1" width="6" height="6" fill="${CAT_COLORS[k] ?? INK}"/><text x="${lx + 9}" y="6.5" font-size="6.5" fill="${INK}">${esc(k)}</text>`;
    }
  }
  rows.forEach((r, i) => {
    const x = padL + band * i + (band - barW) / 2;
    let y = padT + plotH;
    for (const k of series) {
      const v = r.values[k] ?? 0;
      if (v <= 0) continue;
      const h = (v / max) * plotH;
      y -= h;
      out += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0.5, h - 1).toFixed(1)}" fill="${CAT_COLORS[k] ?? '#5a6a7f'}"/>`;
    }
    out += `<text x="${(padL + band * i + band / 2).toFixed(1)}" y="${height - 6}" font-size="6.5" fill="${INK}" text-anchor="middle">${esc(r.label)}</text>`;
  });
  return `${out}</svg>`;
}

export function horizontalBarsSvg(rows: { label: string; value: number }[], color = '#2f5d9e', width = 380, rowH = 16): string {
  const labelW = 110;
  const height = rows.length * rowH + 8;
  const max = Math.max(1, ...rows.map((r) => r.value));
  const plotW = width - labelW - 34;
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
  rows.forEach((r, i) => {
    const y = 4 + i * rowH;
    const w = (r.value / max) * plotW;
    out += `<text x="${labelW - 6}" y="${y + rowH / 2 + 2.5}" font-size="7" fill="#13213a" text-anchor="end">${esc(r.label)}</text>`;
    if (r.value > 0) out += `<rect x="${labelW}" y="${y + 3}" width="${Math.max(1, w).toFixed(1)}" height="${rowH - 6}" fill="${color}"/>`;
    out += `<text x="${labelW + w + 4}" y="${y + rowH / 2 + 2.5}" font-size="7" fill="${INK}">${r.value.toLocaleString('en-US')}</text>`;
  });
  return `${out}</svg>`;
}
