/** Trim and collapse whitespace; empty strings become null. */
export function clean(value, maxLength) {
  if (value === null || value === undefined) return null;
  const s = String(value).replace(/\s+/g, ' ').trim();
  if (s === '') return null;
  return maxLength && s.length > maxLength ? s.slice(0, maxLength) : s;
}

/** Like clean() but keeps line breaks (remarks are multi-line in the workbook). */
export function cleanMultiline(value, maxLength) {
  if (value === null || value === undefined) return null;
  const s = String(value)
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .trim();
  if (s === '') return null;
  return maxLength && s.length > maxLength ? s.slice(0, maxLength) : s;
}

/** "pcrdbatch05.corp.example.local" → "pcrdbatch05"; a name that is an IP address stays whole. */
export function shortHostname(name) {
  const trimmed = name?.trim();
  if (!trimmed) return null;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(trimmed)) return trimmed;
  return trimmed.split('.')[0] || trimmed;
}

/** Normalise a header or value for case/whitespace-insensitive comparison. */
export function normKey(value) {
  return value
    .toLowerCase()
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s*([?/(),:'-])\s*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function toStr(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  return String(value);
}
