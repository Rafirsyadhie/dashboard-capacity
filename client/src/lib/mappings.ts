import type { ActionStatus, Mitigation } from '@/lib/format';

/**
 * The server's value mappings (server/src/domain/mappings.ts), applied in the browser so the
 * follow-up dialog can say what typed text counts as. The server stays the authority on save.
 */
export interface ValueMappingRow {
  mappingType: string;
  sourceValue: string;
  standardValue: string;
}

/** Same as normKey on the server. */
function normKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s*([?/(),:'-])\s*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function lookup(rows: ValueMappingRow[], type: string, text: string): string | undefined {
  const key = normKey(text);
  return rows.find((r) => r.mappingType === type && normKey(r.sourceValue) === key)?.standardValue;
}

const STATUSES: ActionStatus[] = ['NOT_STARTED', 'IN_PROGRESS', 'PENDING', 'ON_HOLD', 'COMPLETED', 'UNMAPPED'];
const MITIGATIONS: Mitigation[] = ['UPGRADE', 'MANAGE', 'TERMINATE', 'UNDECIDED'];

/** Summary Status text -> status: blank is Not Started, unknown text is Unmapped. */
export function mapStatusText(rows: ValueMappingRow[], text: string): ActionStatus {
  const v = text.replace(/\s+/g, ' ').trim();
  if (!v) return 'NOT_STARTED';
  const mapped = lookup(rows, 'ACTION_STATUS', v);
  return mapped && STATUSES.includes(mapped as ActionStatus) ? (mapped as ActionStatus) : 'UNMAPPED';
}

/** Tindak Lanjut text -> mitigation path, falling back to the leading keyword as the server does. */
export function mapMitigationText(rows: ValueMappingRow[], text: string): Mitigation {
  const v = text.replace(/\s+/g, ' ').trim();
  if (!v) return 'UNDECIDED';
  const mapped = lookup(rows, 'MITIGATION_TYPE', v);
  if (mapped && MITIGATIONS.includes(mapped as Mitigation)) return mapped as Mitigation;
  if (/^upgrade\b/i.test(v)) return 'UPGRADE';
  if (/^(terminate|decom)/i.test(v)) return 'TERMINATE';
  if (/^(manage|extend)/i.test(v)) return 'MANAGE';
  return 'UNDECIDED';
}
