/** Same as normKey on the server. */
function normKey(value) {
  return value
    .toLowerCase()
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s*([?/(),:'-])\s*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function lookup(rows, type, text) {
  const key = normKey(text);
  return rows.find((r) => r.mappingType === type && normKey(r.sourceValue) === key)?.standardValue;
}

const STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'PENDING', 'ON_HOLD', 'COMPLETED', 'UNMAPPED'];
const MITIGATIONS = ['UPGRADE', 'MANAGE', 'TERMINATE', 'UNDECIDED'];

/** Summary Status text -> status: blank is Not Started, unknown text is Unmapped. */
export function mapStatusText(rows, text) {
  const v = text.replace(/\s+/g, ' ').trim();
  if (!v) return 'NOT_STARTED';
  const mapped = lookup(rows, 'ACTION_STATUS', v);
  return mapped && STATUSES.includes(mapped) ? mapped : 'UNMAPPED';
}

/** Tindak Lanjut text -> mitigation path, falling back to the leading keyword as the server does. */
export function mapMitigationText(rows, text) {
  const v = text.replace(/\s+/g, ' ').trim();
  if (!v) return 'UNDECIDED';
  const mapped = lookup(rows, 'MITIGATION_TYPE', v);
  if (mapped && MITIGATIONS.includes(mapped)) return mapped;
  if (/^upgrade\b/i.test(v)) return 'UPGRADE';
  if (/^(terminate|decom)/i.test(v)) return 'TERMINATE';
  if (/^(manage|extend)/i.test(v)) return 'MANAGE';
  return 'UNDECIDED';
}
