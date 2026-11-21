/** Trim and collapse whitespace; empty strings become null. */
export function clean(value: unknown, maxLength?: number): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).replace(/\s+/g, ' ').trim();
  if (s === '') return null;
  return maxLength && s.length > maxLength ? s.slice(0, maxLength) : s;
}

/** Like clean() but keeps line breaks (remarks are multi-line in the workbook). */
export function cleanMultiline(value: unknown, maxLength?: number): string | null {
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

/** Normalise a header or value for case/whitespace-insensitive comparison. */
export function normKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s*([?/(),:'-])\s*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function toStr(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  return String(value);
}
