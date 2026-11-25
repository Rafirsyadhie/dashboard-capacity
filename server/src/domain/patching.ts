import { normalizeIpv4 } from '../lib/ip';
import { normKey } from '../lib/text';

/**
 * Patching (vulnerability assessment): one row per finding, with the columns of the patching
 * sheet (reference-data/patching, columns A–R) and their headers as written in the sheet. Column G is shown as
 * "Department" (the sheet's "Dept", decided 2026-11-24); the sheet's Column2 and Column3 are
 * not imported (decided 2026-11-24): their cells are only kept as original values.
 * A finding is a vulnerability (pluginName) found on a host (ip).
 *
 * Computed on the day and never stored:
 *   Count Days  the sheet formula =IF(ISBLANK(Timeline),"",ABS(Timeline-TODAY())) (decided
 *               2026-11-25, §5 Q13); stays in its sheet position (column N).
 *   SLA due     First Seen + sla_cisa days (shown at the far right, marked "app").
 * agingStatus and the other sheet values are kept as written.
 */

export type PatchingFieldType = 'text' | 'longtext' | 'ip' | 'date' | 'datetime' | 'int';

export interface PatchingColumn {
  key: string;
  header: string;
  type: PatchingFieldType;
  maxLength?: number;
  aliases?: string[];
  /** Computed by the app: recognised on import (cell kept as an original value), never stored or edited. */
  computed?: boolean;
}

const LONG = 10_000;

export const PATCHING_COLUMNS: PatchingColumn[] = [
  { key: 'ipAddress', header: 'ip', type: 'ip', maxLength: 100, aliases: ['IP Address', 'IP_Address', 'Host IP'] },
  { key: 'appName', header: 'appname', type: 'text', maxLength: 200, aliases: ['App Name', 'app_name', 'Application', 'Aplikasi'] },
  { key: 'pluginName', header: 'pluginName', type: 'text', maxLength: 500, aliases: ['Plugin Name', 'plugin_name', 'Plugin', 'Vulnerability'] },
  { key: 'solution', header: 'solution', type: 'longtext', maxLength: LONG, aliases: ['Solusi'] },
  { key: 'firstSeen', header: 'First Seen', type: 'datetime', aliases: ['FirstSeen', 'first_seen'] },
  { key: 'pic', header: 'pic', type: 'text', maxLength: 150, aliases: ['PIC Email'] },
  { key: 'department', header: 'Department', type: 'text', maxLength: 100, aliases: ['Dept', 'Dep', 'Departemen'] },
  { key: 'agingStatus', header: 'agingStatus', type: 'text', maxLength: 50, aliases: ['Aging Status', 'aging_status', 'Aging'] },
  { key: 'slaCisa', header: 'sla_cisa', type: 'int', aliases: ['SLA CISA', 'slaCisa', 'SLA'] },
  { key: 'vulnStatus', header: 'vuln_status', type: 'text', maxLength: 50, aliases: ['Vuln Status', 'vulnStatus', 'Vulnerability Status'] },
  { key: 'priorityCisa', header: 'priority_cisa', type: 'text', maxLength: 100, aliases: ['Priority CISA', 'priorityCisa', 'Priority'] },
  { key: 'tindakLanjut', header: 'Tindak Lanjut', type: 'text', maxLength: 100, aliases: ['TindakLanjut', 'Follow Up', 'Follow-up'] },
  { key: 'timeline', header: 'Timeline', type: 'date', aliases: ['Target Date'] },
  { key: 'countDays', header: 'Count Days', type: 'int', aliases: ['CountDays', 'count_days'], computed: true },
  { key: 'status', header: 'Status', type: 'text', maxLength: 100 },
  { key: 'dac', header: 'DAC', type: 'text', maxLength: 100 },
  { key: 'remark', header: 'Remark', type: 'longtext', maxLength: LONG, aliases: ['Remarks'] },
  { key: 'note', header: 'Note', type: 'longtext', maxLength: LONG, aliases: ['Notes', 'Catatan'] },
];

export const PATCHING_COLUMN = new Map(PATCHING_COLUMNS.map((c) => [c.key, c]));
/** The columns stored in patching_items (everything except the computed ones). */
export const PATCHING_STORED_COLUMNS = PATCHING_COLUMNS.filter((c) => !c.computed);

/**
 * Columns the "Update follow-up" dialog may change. Scanner columns and Department
 * are left to the full Edit form; Count Days is computed.
 */
export const PATCHING_FOLLOW_UP_KEYS = ['tindakLanjut', 'timeline', 'status', 'dac', 'pic', 'remark', 'note'] as const;

/** Columns that keep the original cell text next to the parsed date. */
export const RAW_OF: Record<string, string> = { firstSeen: 'firstSeenRaw', timeline: 'timelineRaw' };

/** The column the app adds (far right of the table and exports). */
export const PATCHING_APP_COLUMNS = { slaDue: 'SLA due' } as const;

export interface PatchingViewColumn {
  id: string;
  header: string;
  type: PatchingFieldType | 'sla';
  sortKey: string;
  app?: boolean;
}

export const PATCHING_LAYOUT: PatchingViewColumn[] = [
  ...PATCHING_COLUMNS.map((c) => ({ id: c.key, header: c.header, type: c.type, sortKey: c.key })),
  { id: 'slaDue', header: PATCHING_APP_COLUMNS.slaDue, type: 'sla', sortKey: 'slaDue', app: true },
];

/**
 * Header -> column key; unknown headers map to null. When two headers match the same column,
 * the one written exactly like the sheet header wins, otherwise the first one; the loser is
 * flagged `duplicate` (its cells are still kept as original values).
 */
export function mapPatchingHeaders(headers: { columnIndex: number; header: string }[]): { columnIndex: number; header: string; key: string | null; duplicate?: boolean }[] {
  const index = new Map<string, string>();
  for (const c of PATCHING_COLUMNS) for (const n of [c.header, ...(c.aliases ?? [])]) if (!index.has(normKey(n))) index.set(normKey(n), c.key);
  const candidates = headers.map(({ columnIndex, header }) => ({ columnIndex, header, key: header.trim() ? (index.get(normKey(header)) ?? null) : null }));
  const isCanonical = (c: { header: string; key: string | null }) => !!c.key && normKey(c.header) === normKey(PATCHING_COLUMN.get(c.key)!.header);
  const winner = new Map<string, (typeof candidates)[number]>();
  for (const c of candidates) {
    if (!c.key) continue;
    const current = winner.get(c.key);
    if (!current || (isCanonical(c) && !isCanonical(current))) winner.set(c.key, c);
  }
  return candidates.map((c) => (c.key && winner.get(c.key) !== c ? { columnIndex: c.columnIndex, header: c.header, key: null, duplicate: true } : c));
}

/** Duplicate detection: one finding per IP + pluginName. */
export function patchingKey(v: { ipAddress?: string | null; ipAddressNormalized?: string | null; pluginName?: string | null }): string | null {
  const ip = (v.ipAddressNormalized ?? normalizeIpv4(v.ipAddress).normalized ?? v.ipAddress ?? '').trim().toLowerCase();
  const plugin = (v.pluginName ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!ip && !plugin) return null;
  return `ip:${ip}|p:${plugin}`.slice(0, 600);
}
