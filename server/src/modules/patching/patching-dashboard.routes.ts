import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { requirePermission } from '../../auth/middleware';
import { PERMISSIONS } from '../../auth/permissions';
import { REPORT_HORIZON_MONTHS } from '../../domain/defaults';
import { cached } from '../../lib/cache';
import { addMonthsUtc, todayUtc, toIsoDate } from '../../lib/dates';
import { parse } from '../../lib/http';
import { prisma } from '../../lib/prisma';
import { actionStatusSql, BASE_STATUS_SQL, buildWhere, EMPTY_TOKEN, filterSchema, FROM_SQL, prioritySql, priorityScoreSql, SLA_DUE_SQL, SLA_STATUSES, slaStatusSql, VULN_CLOSED_SQL, type PatchingFilters } from './query';

/**
 * Patching dashboard (BUSINESS_RULES §7, added 2026-11-26): separate from the EOS dashboard, since
 * Patching is not linked to the EOS records. Every figure comes from one filtered base set (a CTE)
 * with the same filters and computed columns as the Patching page, so the numbers match its tabs.
 */
export const patchingDashboardRouter = Router();

type Split = { key: string; label: string; open: number; resolved: number; total: number };

function baseCte(where: Prisma.Sql, today: Date) {
  return Prisma.sql`WITH base AS (
    SELECT p.id, p.ip_address, p.ip_address_normalized, p.app_name, p.plugin_name, p.department, p.tindak_lanjut, p.vuln_status, p.priority_cisa, p.first_seen,
      ${SLA_DUE_SQL} AS sla_due, ${slaStatusSql(today)} AS sla, ${actionStatusSql(today)} AS action, ${prioritySql(today)} AS priority,
      ${priorityScoreSql(today)} AS score, ${BASE_STATUS_SQL} AS base_status, ${VULN_CLOSED_SQL} AS closed
    ${FROM_SQL} ${where}
  )`;
}

const n = (v: unknown) => Number(v ?? 0);

/**
 * Every figure of the Patching dashboard for a set of filters (also used by the Patching report,
 * 2026-11-27, so the report shows the dashboard's numbers).
 */
export async function patchingDashboardData(filters: PatchingFilters, today: Date) {
  const cte = baseCte(buildWhere(filters, today), today);
  const countBy = async (expr: Prisma.Sql) => {
    const rows = await prisma.$queryRaw<{ k: string | null; c: bigint }[]>`${cte} SELECT ${expr} AS k, COUNT(*) AS c FROM base GROUP BY k`;
    return Object.fromEntries(rows.filter((r) => r.k !== null).map((r) => [r.k, n(r.c)])) as Record<string, number>;
  };
  /** Open vs Resolved per value of a column; the top `limit` values by total, the rest folded into "Other". */
  const split = async (column: string, limit?: number): Promise<Split[]> => {
    const rows = await prisma.$queryRaw<{ k: string | null; open: bigint; resolved: bigint }[]>`${cte}
      SELECT ${Prisma.raw(column)} AS k, SUM(sla <> 'RESOLVED') AS open, SUM(sla = 'RESOLVED') AS resolved FROM base GROUP BY k`;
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
  const listCols = Prisma.sql`id, plugin_name, ip_address, app_name, sla_due, DATEDIFF(sla_due, ${today}) AS days, priority`;

  const [kpiRows, sla, action, priority, slaMonths, firstSeenMonths, pastSla, nextSla, byTindakLanjut, byDepartment, byVulnStatus, byPriorityCisa, byApplication, byPlugin] = await Promise.all([
    prisma.$queryRaw<Record<string, unknown>[]>`${cte} SELECT
        COUNT(*) AS total,
        COUNT(DISTINCT COALESCE(ip_address_normalized, ip_address)) AS hosts,
        SUM(sla = 'RESOLVED') AS resolved,
        SUM(sla = 'PASSED') AS slaPassed,
        SUM(sla = 'WITHIN_30') AS dueSoon,
        SUM(action = 'OVERDUE') AS overdue,
        SUM(priority IN ('CRITICAL', 'HIGH')) AS immediate,
        SUM(priority = 'CRITICAL') AS critical,
        SUM(action = 'NOT_STARTED') AS notStarted,
        SUM(base_status = 'COMPLETED') AS done,
        SUM(closed = 1 AND base_status <> 'COMPLETED') AS closedNotDone,
        SUM(action = 'AWAITING_VERIFICATION') AS doneNotClosed
      FROM base`,
    countBy(Prisma.sql`sla`),
    countBy(Prisma.sql`action`),
    // Resolved findings always score 0 (Low), so priority is counted on open findings only.
    countBy(Prisma.sql`CASE WHEN sla = 'RESOLVED' THEN NULL ELSE priority END`),
    // Open findings per SLA due month and priority (the heatmap; the month totals feed the column chart).
    prisma.$queryRaw<{ m: string; priority: string; c: bigint }[]>`${cte}
      SELECT DATE_FORMAT(sla_due, '%Y-%m') AS m, priority, COUNT(*) AS c FROM base
      WHERE sla <> 'RESOLVED' AND sla_due >= ${monthStart} AND sla_due < ${horizon} GROUP BY m, priority`,
    prisma.$queryRaw<{ m: string; open: bigint; resolved: bigint }[]>`${cte}
      SELECT DATE_FORMAT(first_seen, '%Y-%m') AS m, SUM(sla <> 'RESOLVED') AS open, SUM(sla = 'RESOLVED') AS resolved FROM base WHERE first_seen >= ${firstSeenFrom} GROUP BY m`,
    prisma.$queryRaw<Record<string, unknown>[]>`${cte} SELECT ${listCols} FROM base WHERE sla = 'PASSED' ORDER BY sla_due ASC, score DESC, id LIMIT 6`,
    prisma.$queryRaw<Record<string, unknown>[]>`${cte} SELECT ${listCols} FROM base WHERE sla IN ('WITHIN_30', 'LATER') ORDER BY sla_due ASC, score DESC, id LIMIT 6`,
    split('tindak_lanjut'),
    split('department', 10),
    split('vuln_status'),
    split('priority_cisa'),
    split('app_name', 8),
    split('plugin_name', 8),
  ]);

  const k = kpiRows[0] ?? {};
  const kpis = Object.fromEntries(['total', 'hosts', 'resolved', 'slaPassed', 'dueSoon', 'overdue', 'immediate', 'critical', 'notStarted', 'done', 'closedNotDone', 'doneNotClosed'].map((x) => [x, n(k[x])])) as Record<string, number>;
  kpis.open = kpis.total - kpis.resolved;

  const months = (from: Date, length = 12) => Array.from({ length }, (_, i) => toIsoDate(addMonthsUtc(from, i))!.slice(0, 7));
  const slaMonthKeys = months(monthStart, REPORT_HORIZON_MONTHS.PATCHING);
  const inMonth = (m: string) => slaMonths.filter((r) => r.m === m);
  const item = (r: Record<string, unknown>) => ({
    id: n(r.id),
    pluginName: (r.plugin_name as string | null) ?? null,
    ipAddress: (r.ip_address as string | null) ?? null,
    appName: (r.app_name as string | null) ?? null,
    slaDue: r.sla_due instanceof Date ? toIsoDate(r.sla_due) : null,
    days: n(r.days),
    priority: r.priority as string,
  });

  return {
    asOf: toIsoDate(today),
    kpis,
    sla: Object.fromEntries(SLA_STATUSES.map((s) => [s, sla[s] ?? 0])),
    actionStatus: action,
    priority,
    slaByMonth: slaMonthKeys.map((m) => ({ month: m, count: inMonth(m).reduce((sum, r) => sum + n(r.c), 0) })),
    slaByMonthPriority: slaMonthKeys.map((m) => ({ month: m, ...Object.fromEntries(inMonth(m).map((r) => [r.priority, n(r.c)])) })),
    firstSeenByMonth: months(firstSeenFrom).map((m) => {
      const r = firstSeenMonths.find((x) => x.m === m);
      return { month: m, open: n(r?.open), resolved: n(r?.resolved) };
    }),
    pastSla: pastSla.map(item),
    nextSla: nextSla.map(item),
    byTindakLanjut,
    byDepartment,
    byVulnStatus,
    byPriorityCisa,
    byApplication,
    byPlugin,
  };
}

export type PatchingDashboardData = Awaited<ReturnType<typeof patchingDashboardData>>;

patchingDashboardRouter.get('/', requirePermission(PERMISSIONS.DASHBOARD_VIEW), async (req, res) => {
  // The dashboard has no tabs; every other Patching filter applies.
  const filters = { ...parse(filterSchema, req.query), tab: undefined };
  const today = todayUtc();
  const key = `patching-dashboard:${toIsoDate(today)}:${JSON.stringify(filters)}`;
  res.json(await cached(key, 30_000, () => patchingDashboardData(filters, today)));
});
