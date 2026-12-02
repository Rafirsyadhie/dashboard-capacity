import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { requirePermission } from '../auth/middleware';
import { PERMISSIONS } from '../auth/permissions';
import { REPORT_HORIZON_MONTHS } from '../domain/defaults';
import { loadRecommendationConfig } from '../domain/recommendation/service';
import { cached } from '../lib/cache';
import { addDaysUtc, addMonthsUtc, todayUtc, toIsoDate } from '../lib/dates';
import { parse } from '../lib/http';
import { prisma } from '../lib/prisma';
import { buildWhere, displayStatusSql, filterSchema, FROM_SQL, type RecordFilters } from './records/query';

/**
 * Executive dashboard. Every number is computed from the database with GROUP BY
 * queries over one filtered base set (a CTE), so all KPIs and charts respond to the
 * same filters. Nothing is hard-coded.
 */
export const dashboardRouter = Router();

type Cat = 'OS' | 'DB' | 'HW';
export interface Breakdown { OS: number; DB: number; HW: number; total: number }
export const zero = (): Breakdown => ({ OS: 0, DB: 0, HW: 0, total: 0 });

export function baseCte(f: RecordFilters, today: Date) {
  return Prisma.sql`WITH base AS (
    SELECT r.id, r.category, r.eos_date, r.eos_year, r.eos_quarter, r.criticality, r.support_group, r.server_location,
      r.application_id, pa.mitigation_type, pa.status AS action_status, pa.target_date,
      rec.priority, rec.phase, ${displayStatusSql(today)} AS ds
    ${FROM_SQL} ${buildWhere(f, today)}
  )`;
}

export async function grouped(cte: Prisma.Sql, keyExpr: Prisma.Sql, where: Prisma.Sql = Prisma.empty) {
  const rows = await prisma.$queryRaw<{ k: unknown; category: Cat; n: bigint }[]>`${cte}
    SELECT ${keyExpr} AS k, category, COUNT(*) AS n FROM base ${where} GROUP BY k, category`;
  const map = new Map<string, Breakdown>();
  for (const r of rows) {
    const key = r.k === null || r.k === '' ? '__EMPTY__' : String(r.k);
    const b = map.get(key) ?? zero();
    b[r.category] += Number(r.n);
    b.total += Number(r.n);
    map.set(key, b);
  }
  return map;
}

function toRows(map: Map<string, Breakdown>, order?: string[], labels?: Record<string, string>) {
  const keys = order ? [...order.filter((k) => map.has(k)), ...[...map.keys()].filter((k) => !order.includes(k))] : [...map.keys()];
  return keys.map((key) => ({ key, label: key === '__EMPTY__' ? 'Not recorded' : (labels?.[key] ?? key), ...map.get(key)! }));
}

export function topN(map: Map<string, Breakdown>, n: number, labels?: Map<string, string>, withOther = true) {
  const sorted = [...map.entries()].sort((a, b) => b[1].total - a[1].total);
  const top = sorted.slice(0, n).map(([key, b]) => ({ key, label: key === '__EMPTY__' ? 'Not recorded' : (labels?.get(key) ?? key), ...b }));
  const rest = sorted.slice(n);
  if (rest.length && withOther) {
    const other = zero();
    for (const [, b] of rest) (['OS', 'DB', 'HW', 'total'] as const).forEach((k) => (other[k] += b[k]));
    top.push({ key: '__OTHER__', label: `Other (${rest.length})`, ...other });
  }
  return top;
}

const KPI_KEYS = ['total', 'eosReached', 'eosReachedOpen', 'approaching', 'noDate', 'immediate', 'critical', 'completed', 'ongoing', 'notStarted', 'overdue', 'attention'] as const;
export type Kpis = Record<(typeof KPI_KEYS)[number], Breakdown>;

/** Key figures per category, over the filtered base set (also used by the dashboard PDF report). */
export async function loadKpis(cte: Prisma.Sql, today: Date, approachEnd: Date): Promise<Kpis> {
  const kpiRows = await prisma.$queryRaw<Record<string, unknown>[]>`${cte}
          SELECT category,
            COUNT(*) AS total,
            COUNT(*) FILTER (WHERE eos_date < ${today}) AS "eosReached",
            COUNT(*) FILTER (WHERE eos_date < ${today} AND ds <> 'COMPLETED') AS "eosReachedOpen",
            COUNT(*) FILTER (WHERE eos_date >= ${today} AND eos_date <= ${approachEnd}) AS approaching,
            COUNT(*) FILTER (WHERE eos_date IS NULL) AS "noDate",
            COUNT(*) FILTER (WHERE priority IN ('CRITICAL', 'HIGH') AND ds <> 'COMPLETED') AS immediate,
            COUNT(*) FILTER (WHERE priority = 'CRITICAL' AND ds <> 'COMPLETED') AS critical,
            COUNT(*) FILTER (WHERE ds = 'COMPLETED') AS completed,
            COUNT(*) FILTER (WHERE ds IN ('IN_PROGRESS', 'PENDING', 'ON_HOLD')) AS ongoing,
            COUNT(*) FILTER (WHERE ds = 'NOT_STARTED') AS "notStarted",
            COUNT(*) FILTER (WHERE ds = 'OVERDUE') AS overdue,
            COUNT(*) FILTER (WHERE ds = 'REQUIRES_ATTENTION') AS attention
          FROM base GROUP BY category`;
  const kpis = Object.fromEntries(KPI_KEYS.map((k) => [k, zero()])) as Kpis;
  for (const row of kpiRows) {
    const cat = row.category as Cat;
    for (const k of KPI_KEYS) {
      const v = Number(row[k] ?? 0);
      kpis[k][cat] += v;
      kpis[k].total += v;
    }
  }
  return kpis;
}

dashboardRouter.get('/', requirePermission(PERMISSIONS.DASHBOARD_VIEW), async (req, res) => {
  const filters = parse(filterSchema, req.query);
  const today = todayUtc();
  const key = `dashboard:${today.toISOString().slice(0, 10)}:${JSON.stringify(filters)}`;
  const data = await cached(key, 30_000, async () => {
    const config = await loadRecommendationConfig();
    const approachEnd = addMonthsUtc(today, config.approachingWindowMonths);
    const cte = baseCte(filters, today);
    // Heatmap: one column per month of the team's 24-month EOS report, starting this month (§8).
    const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    const monthKeys = Array.from({ length: REPORT_HORIZON_MONTHS.EOS }, (_, i) => toIsoDate(addMonthsUtc(monthStart, i))!.slice(0, 7));

    const [kpis, byMonth, byYear, openByYear, byQuarter, byCriticality, byApplication, bySupportGroup, byMitigation, byStatus, byPriority, byPhase, byLocation] =
      await Promise.all([
        loadKpis(cte, today, approachEnd),
        grouped(
          cte,
          Prisma.sql`to_char(eos_date, 'YYYY-MM')`,
          Prisma.sql`WHERE eos_date >= ${monthStart} AND eos_date < ${addMonthsUtc(monthStart, REPORT_HORIZON_MONTHS.EOS)}`,
        ),
        grouped(cte, Prisma.sql`eos_year`),
        grouped(cte, Prisma.sql`eos_year`, Prisma.sql`WHERE ds <> 'COMPLETED'`),
        grouped(
          cte,
          Prisma.sql`CONCAT(eos_year, '-Q', eos_quarter)`,
          Prisma.sql`WHERE eos_date >= ${new Date(Date.UTC(today.getUTCFullYear() - 1, 0, 1))} AND eos_date < ${new Date(Date.UTC(today.getUTCFullYear() + 3, 0, 1))}`,
        ),
        grouped(cte, Prisma.sql`criticality`),
        grouped(cte, Prisma.sql`application_id`),
        grouped(cte, Prisma.sql`support_group`),
        grouped(cte, Prisma.sql`COALESCE(mitigation_type, 'UNDECIDED')`),
        grouped(cte, Prisma.sql`ds`),
        grouped(cte, Prisma.sql`priority`, Prisma.sql`WHERE ds <> 'COMPLETED'`),
        grouped(cte, Prisma.sql`phase`),
        grouped(cte, Prisma.sql`server_location`),
      ]);

    const present = [...byYear.keys()].filter((k) => k !== '__EMPTY__').map(Number);
    // Continuous axis: years without records appear as zero instead of disappearing.
    const years: number[] = [];
    if (present.length) for (let y = Math.min(...present); y <= Math.max(...present); y++) years.push(y);
    const yearRows = years.map((y) => {
      const all = byYear.get(String(y)) ?? zero();
      const open = openByYear.get(String(y)) ?? zero();
      return { year: y, ...all, openOS: open.OS, openDB: open.DB, openHW: open.HW, openTotal: open.total };
    });

    const quarterRows: { key: string; label: string; year: number; quarter: number; OS: number; DB: number; HW: number; total: number; isPast: boolean }[] = [];
    const currentQ = Math.floor(today.getUTCMonth() / 3) + 1;
    for (let y = today.getUTCFullYear() - 1; y < today.getUTCFullYear() + 3; y++) {
      for (let q = 1; q <= 4; q++) {
        const b = byQuarter.get(`${y}-Q${q}`) ?? zero();
        quarterRows.push({ key: `${y}-Q${q}`, label: `Q${q} ${String(y).slice(2)}`, year: y, quarter: q, ...b, isPast: y < today.getUTCFullYear() || (y === today.getUTCFullYear() && q < currentQ) });
      }
    }

    return {
      asOf: toIsoDate(today),
      approachingWindowMonths: config.approachingWindowMonths,
      approachingUntil: toIsoDate(approachEnd),
      kpis,
      byYear: yearRows,
      byMonth: monthKeys.map((month) => ({ month, ...(byMonth.get(month) ?? zero()) })),
      noDate: byYear.get('__EMPTY__') ?? zero(),
      byQuarter: quarterRows,
      byCriticality: toRows(byCriticality, ['Critical', 'Moderate', 'Non Critical']),
      byApplication: topN(byApplication, 8, new Map((await prisma.application.findMany({ select: { id: true, name: true } })).map((a) => [String(a.id), a.name]))),
      bySupportGroup: topN(bySupportGroup, 8),
      byMitigation: toRows(byMitigation, ['UPGRADE', 'MANAGE', 'TERMINATE', 'UNDECIDED'], { UPGRADE: 'Upgrade', MANAGE: 'Extend / Manage', TERMINATE: 'Terminate', UNDECIDED: 'Undecided' }),
      byActionStatus: toRows(byStatus, ['NOT_STARTED', 'IN_PROGRESS', 'PENDING', 'ON_HOLD', 'REQUIRES_ATTENTION', 'OVERDUE', 'COMPLETED'], {
        NOT_STARTED: 'Not started', IN_PROGRESS: 'In progress', PENDING: 'Pending', ON_HOLD: 'On hold', REQUIRES_ATTENTION: 'Requires attention', OVERDUE: 'Overdue', COMPLETED: 'Completed',
      }),
      byPriority: toRows(byPriority, ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'], { CRITICAL: 'Critical', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' }),
      byPhase: toRows(byPhase, ['REACHED', 'IMMEDIATE', 'MEDIUM_TERM', 'LONG_TERM', 'MONITOR', 'NO_DATE'], {
        REACHED: 'EOS reached', IMMEDIATE: 'Immediate', MEDIUM_TERM: 'Medium-term', LONG_TERM: 'Long-term', MONITOR: 'Monitor', NO_DATE: 'No EOS date',
      }),
      byLocation: toRows(byLocation),
    };
  });
  res.json(data);
});

/** Upcoming EOS events and mitigation deadlines (timeline panel). */
dashboardRouter.get('/timeline', requirePermission(PERMISSIONS.DASHBOARD_VIEW), async (req, res) => {
  const filters = parse(filterSchema, req.query);
  const today = todayUtc();
  const horizon = addMonthsUtc(today, 12);
  const key = `timeline:${today.toISOString().slice(0, 10)}:${JSON.stringify(filters)}`;
  const data = await cached(key, 30_000, async () => {
    const where = buildWhere(filters, today);
    const ds = displayStatusSql(today);
    const and = where.sql ? Prisma.sql`${where} AND` : Prisma.sql`WHERE`;
    const [months, events, deadlines] = await Promise.all([
      prisma.$queryRaw<{ m: string; category: Cat; n: bigint; open: bigint }[]>`
        SELECT to_char(r.eos_date, 'YYYY-MM') AS m, r.category, COUNT(*) AS n, COUNT(*) FILTER (WHERE ${ds} <> 'COMPLETED') AS open
        ${FROM_SQL} ${and} r.eos_date >= ${today} AND r.eos_date < ${horizon}
        GROUP BY m, r.category ORDER BY m`,
      prisma.$queryRaw<Record<string, unknown>[]>`
        SELECT r.id, r.category, a.asset_name, a.ip_address_normalized, r.eos_date, (r.eos_date - ${today}::date) AS days, rec.priority, ${ds} AS ds,
          COALESCE(od.os_normalized, dd.db_name, CONCAT_WS(' ', r.hardware_vendor, r.hardware_model)) AS subject
        ${FROM_SQL} ${and} r.eos_date >= ${today} AND r.eos_date < ${horizon} AND ${ds} <> 'COMPLETED'
        ORDER BY r.eos_date ASC, rec.score DESC LIMIT 8`,
      prisma.$queryRaw<Record<string, unknown>[]>`
        SELECT r.id, r.category, a.asset_name, a.ip_address_normalized, pa.target_date, (pa.target_date - ${today}::date) AS days, pa.mitigation_type, rec.priority,
          COALESCE(od.os_normalized, dd.db_name, CONCAT_WS(' ', r.hardware_vendor, r.hardware_model)) AS subject
        ${FROM_SQL} ${and} pa.status <> 'COMPLETED' AND pa.target_date >= ${today} AND pa.target_date <= ${addDaysUtc(today, 90)}
        ORDER BY pa.target_date ASC LIMIT 8`,
    ]);
    const monthKeys: string[] = [];
    for (let i = 0; i < 12; i++) monthKeys.push(toIsoDate(addMonthsUtc(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)), i))!.slice(0, 7));
    const byMonth = monthKeys.map((m) => {
      const row = { month: m, OS: 0, DB: 0, HW: 0, total: 0, open: 0 };
      for (const x of months.filter((y) => y.m === m)) {
        row[x.category] += Number(x.n);
        row.total += Number(x.n);
        row.open += Number(x.open);
      }
      return row;
    });
    const item = (r: Record<string, unknown>, dateKey: string) => ({
      id: Number(r.id),
      category: r.category,
      name: (r.asset_name as string | null) ?? (r.ip_address_normalized as string | null),
      subject: r.subject,
      date: r[dateKey] instanceof Date ? toIsoDate(r[dateKey] as Date) : null,
      days: Number(r.days),
      priority: r.priority,
      mitigationType: r.mitigation_type ?? null,
    });
    return { byMonth, events: events.map((r) => item(r, 'eos_date')), deadlines: deadlines.map((r) => item(r, 'target_date')) };
  });
  res.json(data);
});
