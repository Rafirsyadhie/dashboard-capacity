import { Prisma } from '@prisma/client';
import { loadRecommendationConfig } from '../../domain/recommendation/service.js';
import { addMonthsUtc } from '../../lib/dates.js';
import { prisma } from '../../lib/prisma.js';
import { baseCte, grouped, loadKpis, topN } from '../dashboard.routes.js';
import { CAT_COLORS, CAT_LABEL, monthHeatmapSvg, stackedBarsHSvg, stackedColumnsSvg, stateBarsSvg } from './svg.js';

/**
 * Dashboard-style summary for the EOS PDF reports (2026-11-26, at the project owner's request):
 * the report of each EOS page (OS, DB, Hardware) opens with the dashboard's important parts for
 * its category: the key figures, EOS dates per year, follow-up progress and criticality, two month heatmaps (this year and next year, Jan–Dec, one colour
 * scale) and the top 5 applications and support groups. Every number comes from the dashboard's
 * own queries (dashboard.routes.js), with the report's filters.
 */

const ALL = ['OS', 'DB', 'HW'];
const NAVY = '#12325b';
const INK = '#5a6a7f';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const sectionTitle = (text, sub) => ({
  stack: [{ text, fontSize: 9.5, bold: true, color: NAVY }, ...(sub ? [{ text: sub, fontSize: 7, color: INK, margin: [0, 1, 0, 0] }] : [])],
  margin: [0, 0, 0, 5],
});

/** Category colour keys (squares drawn on a canvas; the PDF font has no square glyph). */
function legend(cats) {
  const names = { OS: 'Operating system', DB: 'Database', HW: 'Hardware' };
  // Fixed widths: 'auto' columns stretch apart in pdfmake.
  return {
    columns: cats.flatMap((c) => [
      { width: 9, canvas: [{ type: 'rect', x: 0, y: 1.5, w: 6, h: 6, color: CAT_COLORS[c] }] },
      { width: names[c].length * 3.6 + 12, text: names[c], fontSize: 7, color: INK },
    ]),
    columnGap: 0,
    margin: [0, 0, 0, 4],
  };
}

/** Pdfmake content for the summary, plus the number of records it covers. */
export async function dashboardSummary(filters, today) {
  const cats = filters.category.length ? ALL.filter((c) => filters.category.includes(c)) : ALL;
  const config = await loadRecommendationConfig();
  const approachEnd = addMonthsUtc(today, config.approachingWindowMonths);
  const cte = baseCte(filters, today);
  const year = today.getUTCFullYear();
  const from = new Date(Date.UTC(year, 0, 1));
  const to = new Date(Date.UTC(year + 2, 0, 1));

  const [kpis, byMonth, byApplication, bySupportGroup, appNames, byYear, byCriticality] = await Promise.all([
    loadKpis(cte, today, approachEnd),
    grouped(cte, Prisma.sql`to_char(eos_date, 'YYYY-MM')`, Prisma.sql`WHERE eos_date >= ${from} AND eos_date < ${to}`),
    grouped(cte, Prisma.sql`application_id`),
    grouped(cte, Prisma.sql`support_group`),
    prisma.application.findMany({ select: { id: true, name: true } }),
    grouped(cte, Prisma.sql`eos_year`),
    grouped(cte, Prisma.sql`criticality`),
  ]);
  const topApps = topN(byApplication, 5, new Map(appNames.map((a) => [String(a.id), a.name])), false);
  const topGroups = topN(bySupportGroup, 5, undefined, false);

  // --- Key figures (same tiles and captions as the dashboard) ---------------------------
  const split = (b) => (cats.length > 1 ? cats.map((c) => `${c} ${b[c].toLocaleString('en-US')}`).join('  ·  ') : '');
  const tiles = [
    ['Monitored EOS records', kpis.total, 'All records matching the filters'],
    ['EOS overdue', kpis.eosOverdue, 'EOS date overdue, not completed'],
    ['Approaching EOS', kpis.approaching, `Within the next ${config.approachingWindowMonths} months`],
    ['Need immediate attention', kpis.immediate, 'Critical or High priority, not completed'],
    ['Target date missed', kpis.targetMissed, 'Target completion date overdue, not completed'],
    ['Follow-up ongoing', kpis.ongoing, 'In progress, pending or on hold'],
    ['Follow-up completed', kpis.completed, 'Follow-up marked as completed'],
  ];
  const tileRow = {
    table: {
      widths: tiles.map(() => '*'),
      body: [
        tiles.map(
          ([label, b, caption]) =>
            ({
              stack: [
                { text: label, fontSize: 7, color: INK },
                { text: b.total.toLocaleString('en-US'), fontSize: 16, bold: true, margin: [0, 2, 0, 1] },
                { text: caption, fontSize: 6.3, color: INK },
                ...(split(b) ? [{ text: split(b), fontSize: 6.5, margin: [0, 3, 0, 0] }] : []),
              ],
              margin: [6, 5, 6, 5],
            }),
        ),
      ],
    },
    layout: { hLineWidth: () => 0.5, vLineWidth: () => 0.5, hLineColor: () => '#dbe1e9', vLineColor: () => '#dbe1e9' },
    margin: [0, 0, 0, 14],
  };

  // --- EOS dates per year · Follow-up progress · Criticality (as on the dashboard) --------
  const present = [...byYear.keys()].filter((k) => k !== '__EMPTY__').map(Number);
  const years = [];
  // Continuous axis, like the dashboard: years without records show as zero.
  if (present.length) for (let y = Math.min(...present); y <= Math.max(...present); y++) years.push(y);
  const yearChart = stackedColumnsSvg(years.map((y) => ({ label: String(y), values: { ...(byYear.get(String(y)) ?? {}) } })), cats, 245, 150);
  // The five follow-up states (client/src/lib/progress.js): every record is in exactly one.
  const progress = [
    { label: 'Completed', value: kpis.completed.total, color: '#2e7d4f' },
    { label: 'On track', value: kpis.ongoing.total + kpis.notStarted.total, color: '#3f6fb5' },
    { label: 'Requires attention', value: kpis.attention.total, color: '#c7860a' },
    { label: 'Target date missed', value: kpis.overdue.total, color: '#c23a2b' },
    { label: 'EOS overdue', value: kpis.eosOverdue.total, color: '#9f1239' },
  ];
  const critOrder = ['Critical', 'Moderate', 'Non Critical'];
  const critKeys = [...critOrder.filter((k) => byCriticality.has(k)), ...[...byCriticality.keys()].filter((k) => !critOrder.includes(k))];
  const critRows = critKeys.map((k) => ({ label: k === '__EMPTY__' ? 'Not recorded' : k, values: { ...byCriticality.get(k) } }));
  const panel = (titleText, sub, body) => ({ stack: [sectionTitle(titleText, sub), body], unbreakable: true });
  const overviewRow = {
    columns: [
      panel('EOS dates per year', 'Records whose EOS date falls in each year', { svg: yearChart, width: 245 }),
      panel('Follow-up progress', 'Follow-up status of every record', { svg: stateBarsSvg(progress, 245), width: 245 }),
      panel('Criticality', 'Business criticality of each record', critRows.length ? { svg: stackedBarsHSvg(critRows, cats, 245, 20, 78), width: 245 } : { text: 'No records.', fontSize: 7.5, color: INK }),
    ],
    columnGap: 25,
    margin: [0, 0, 0, 14],
  };

  // --- Heatmaps: this year and next year, one shared colour scale ------------------------
  const months = (y) => MONTHS.map((label, i) => ({ key: `${y}-${String(i + 1).padStart(2, '0')}`, label, current: y === year && i === today.getUTCMonth() }));
  const cell = (cat, month) => byMonth.get(month)?.[cat] ?? 0;
  const max = Math.max(1, ...[...months(year), ...months(year + 1)].flatMap((m) => cats.map((c) => cell(c, m.key))));
  const heatmap = (y) => ({
    stack: [
      sectionTitle(`EOS per month · ${y}`, y === year ? 'Records whose EOS date falls in each month of this year; the current month is in bold.' : 'Records whose EOS date falls in each month of next year.'),
      { svg: monthHeatmapSvg({ months: months(y), rows: cats.map((c) => ({ key: c, label: CAT_LABEL[c], color: CAT_COLORS[c] })), value: cell, max }), width: 786 },
    ],
    margin: [0, 0, 0, 12],
    unbreakable: true,
  });

  // --- Top 5 lists ----------------------------------------------------------------------
  const top = (titleText, rows) => ({
    stack: [
      sectionTitle(titleText, cats.length > 1 ? 'Records per category; top 5 by number of records.' : 'Top 5 by number of records.'),
      ...(cats.length > 1 ? [legend(cats)] : []),
      rows.length ? { svg: stackedBarsHSvg(rows.map((r) => ({ label: r.label, values: { OS: r.OS, DB: r.DB, HW: r.HW } })), cats), width: 380 } : { text: 'No records.', fontSize: 7.5, color: INK },
    ],
    unbreakable: true,
  });

  return { content: [tileRow, overviewRow, heatmap(year), heatmap(year + 1), { columns: [top('Top 5 applications', topApps), top('Top 5 support groups', topGroups)], columnGap: 26 }], total: kpis.total.total };
}
