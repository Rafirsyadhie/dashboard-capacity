import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { requirePermission } from '../../auth/middleware.js';
import { PERMISSIONS } from '../../auth/permissions.js';
import { REPORT_HORIZON_MONTHS } from '../../domain/defaults.js';
import { cached } from '../../lib/cache.js';
import { addMonthsUtc, todayUtc, toIsoDate } from '../../lib/dates.js';
import { parse } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { actionStatusSql, buildWhere, EMPTY_TOKEN, filterSchema, FROM_SQL, prioritySql, priorityScoreSql, SLA_DUE_SQL, SLA_STATUSES, slaStatusSql, STATUS_GROUPS, statusGroupSql, timelineMissedSql } from './query.js';

/**
 * Patching dashboard (BUSINESS_RULES §7, added 2026-11-26): separate from the EOS dashboard, since
 * Patching is not linked to the EOS records. Every figure comes from one filtered base set (a CTE)
 * with the same filters and computed columns as the Patching page, so the numbers match its tabs.
 */
export const patchingDashboardRouter = Router();

function baseCte(where, today) {
  return Prisma.sql`WITH base AS (
    SELECT p.id, p.ip_address, p.ip_address_normalized, p.app_name, p.plugin_name, p.group_name, p.tindak_lanjut, p.vuln_status, p.exploit_available, p.first_seen,
      ${SLA_DUE_SQL} AS sla_due, ${slaStatusSql(today)} AS sla, ${actionStatusSql(today)} AS action, ${timelineMissedSql(today)} AS timeline_missed, ${prioritySql(today)} AS priority,
      ${priorityScoreSql(today)} AS score, ${statusGroupSql()} AS sg
    ${FROM_SQL} ${where}
  )`;
}

const n = (v) => Number(v ?? 0);

/**
 * Every figure of the Patching dashboard for a set of filters (also used by the Patching report,
 * 2026-11-27, so the report shows the dashboard's numbers).
 */
export async function patchingDashboardData(filters, today) {
  const cte = baseCte(buildWhere(filters, today), today);
  const countBy = async (expr) => {
    const rows = await prisma.$queryRaw`${cte} SELECT ${expr} AS k, COUNT(*) AS c FROM base GROUP BY k`;
    return Object.fromEntries(rows.filter((r) => r.k !== null).map((r) => [r.k, n(r.c)]));
  };
  /** Open vs Resolved per value of a column; the top `limit` values by total, the rest folded into "Other". */
  const split = async (column, limit) => {
    const rows = await prisma.$queryRaw`${cte}
      SELECT ${Prisma.raw(column)} AS k, COUNT(*) FILTER (WHERE sla <> 'RESOLVED') AS open, COUNT(*) FILTER (WHERE sla = 'RESOLVED') AS resolved FROM base GROUP BY k`;
    const all = rows
      .map((r) => {
        const empty = r.k === null || String(r.k).trim() === '';
        return { key: empty ? EMPTY_TOKEN : String(r.k), label: empty ? 'Not recorded' : String(r.k), open: n(r.open), resolved: n(r.resolved), total: n(r.open) + n(r.resolved) };
      })
      .sort((a, b) => b.open - a.open || b.total - a.total || a.label.localeCompare(b.label));
    if (!limit || all.length <= limit) return all;
    const rest = all.slice(limit);
    const other = rest.reduce((o, r) => ({ ...o, open: o.open + r.open, resolved: o.resolved + r.resolved, total: o.total + r.total }), { key: '__OTHER__', label: `Other (${rest.length})`, open: 0, resolved: 0, total: 0 });
    return [...all.slice(0, limit), other];
  };
  // SLA due per month over the team's 6-month patching report, starting this month (§8, 2026-11-26).
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const horizon = addMonthsUtc(monthStart, REPORT_HORIZON_MONTHS.PATCHING);
  const firstSeenFrom = addMonthsUtc(monthStart, -11);
  const listCols = Prisma.sql`id, plugin_name, ip_address, app_name, sla_due, (sla_due - ${today}::date) AS days, priority`;

  const [kpiRows, sla, action, priority, slaMonths, firstSeenMonths, pastSla, nextSla, byTindakLanjut, byGroup, byVulnStatus, byExploitAvailable, byApplication, byPlugin] = await Promise.all([
    prisma.$queryRaw`${cte} SELECT
        COUNT(*) AS total,
        COUNT(DISTINCT COALESCE(ip_address_normalized, ip_address)) AS hosts,
        COUNT(*) FILTER (WHERE sla = 'RESOLVED') AS resolved,
        COUNT(*) FILTER (WHERE sla = 'PASSED') AS "slaPassed",
        COUNT(*) FILTER (WHERE sla = 'WITHIN_30') AS "dueSoon",
        COUNT(*) FILTER (WHERE timeline_missed) AS overdue,
        COUNT(*) FILTER (WHERE priority IN ('CRITICAL', 'HIGH')) AS immediate,
        COUNT(*) FILTER (WHERE priority = 'CRITICAL') AS critical,
        COUNT(*) FILTER (WHERE action = 'NOT_STARTED') AS "notStarted"
      FROM base`,
    countBy(Prisma.sql`sla`),
    countBy(Prisma.sql`action`),
    // Resolved findings always score 0 (Low), so priority is counted on open findings only.
    countBy(Prisma.sql`CASE WHEN sla = 'RESOLVED' THEN NULL ELSE priority END`),
    // Findings per SLA due month, priority and status group (the heatmap and its buttons; the open
    // findings also feed the column chart and the report).
    prisma.$queryRaw`${cte}
      SELECT to_char(sla_due, 'YYYY-MM') AS m, priority, sg, COUNT(*) AS c FROM base
      WHERE sla_due >= ${monthStart} AND sla_due < ${horizon} GROUP BY m, priority, sg`,
    prisma.$queryRaw`${cte}
      SELECT to_char(first_seen, 'YYYY-MM') AS m, COUNT(*) FILTER (WHERE sla <> 'RESOLVED') AS open, COUNT(*) FILTER (WHERE sla = 'RESOLVED') AS resolved FROM base WHERE first_seen >= ${firstSeenFrom} GROUP BY m`,
    prisma.$queryRaw`${cte} SELECT ${listCols} FROM base WHERE sla = 'PASSED' ORDER BY sla_due ASC, score DESC, id LIMIT 6`,
    prisma.$queryRaw`${cte} SELECT ${listCols} FROM base WHERE sla IN ('WITHIN_30', 'LATER') ORDER BY sla_due ASC, score DESC, id LIMIT 6`,
    split('tindak_lanjut'),
    split('group_name', 10),
    split('vuln_status'),
    split('exploit_available'),
    split('app_name', 8),
    split('plugin_name', 8),
  ]);

  const k = kpiRows[0] ?? {};
  const kpis = Object.fromEntries(['total', 'hosts', 'resolved', 'slaPassed', 'dueSoon', 'overdue', 'immediate', 'critical', 'notStarted'].map((x) => [x, n(k[x])]));
  kpis.open = kpis.total - kpis.resolved;

  const months = (from, length = 12) => Array.from({ length }, (_, i) => toIsoDate(addMonthsUtc(from, i)).slice(0, 7));
  const slaMonthKeys = months(monthStart, REPORT_HORIZON_MONTHS.PATCHING);
  const inMonth = (m) => slaMonths.filter((r) => r.m === m && r.sg !== 'COMPLETED');
  const perPriority = (rows) => {
    const out = {};
    for (const r of rows) out[r.priority] = (out[r.priority] ?? 0) + n(r.c);
    return out;
  };
  const item = (r) => ({
    id: n(r.id),
    pluginName: r.plugin_name ?? null,
    ipAddress: r.ip_address ?? null,
    appName: r.app_name ?? null,
    slaDue: r.sla_due instanceof Date ? toIsoDate(r.sla_due) : null,
    days: n(r.days),
    priority: r.priority,
  });

  return {
    asOf: toIsoDate(today),
    kpis,
    sla: Object.fromEntries(SLA_STATUSES.map((s) => [s, sla[s] ?? 0])),
    actionStatus: action,
    priority,
    slaByMonth: slaMonthKeys.map((m) => ({ month: m, count: inMonth(m).reduce((sum, r) => sum + n(r.c), 0) })),
    slaByMonthPriority: slaMonthKeys.map((m) => ({ month: m, ...perPriority(inMonth(m)) })),
    /** The heatmap per button (2026-12-10): ALL, then each status group; Completed findings are always Low priority. */
    slaHeatmap: Object.fromEntries(
      ['ALL', ...STATUS_GROUPS].map((g) => [g, slaMonthKeys.map((m) => ({ month: m, ...perPriority(slaMonths.filter((r) => r.m === m && (g === 'ALL' || r.sg === g))) }))]),
    ),
    firstSeenByMonth: months(firstSeenFrom).map((m) => {
      const r = firstSeenMonths.find((x) => x.m === m);
      return { month: m, open: n(r?.open), resolved: n(r?.resolved) };
    }),
    pastSla: pastSla.map(item),
    nextSla: nextSla.map(item),
    byTindakLanjut,
    byGroup,
    byVulnStatus,
    byExploitAvailable,
    byApplication,
    byPlugin,
  };
}

patchingDashboardRouter.get('/', requirePermission(PERMISSIONS.PATCHING_VIEW), async (req, res) => {
  // The dashboard has no tabs; every other Patching filter applies.
  const filters = { ...parse(filterSchema, req.query), tab: undefined };
  const today = todayUtc();
  const key = `patching-dashboard:${toIsoDate(today)}:${JSON.stringify(filters)}`;
  res.json(await cached(key, 30_000, () => patchingDashboardData(filters, today)));
});
