/**
 * Date helpers. All calendar dates are represented as JS Dates at 00:00 UTC so they
 * round-trip through MySQL DATE columns without time-zone drift. Date-times taken
 * from the workbook (e.g. "2026-12-18 14:00:00.000") keep their wall-clock values
 * in UTC components.
 */

const MONTHS: Record<string, number> = {
  jan: 0, january: 0, januari: 0,
  feb: 1, february: 1, februari: 1, peb: 1,
  mar: 2, march: 2, maret: 2,
  apr: 3, april: 3,
  may: 4, mei: 4,
  jun: 5, june: 5, juni: 5,
  jul: 6, july: 6, juli: 6,
  aug: 7, august: 7, agu: 7, ags: 7, agt: 7, agustus: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9, okt: 9, oktober: 9,
  nov: 10, november: 10, nop: 10,
  dec: 11, december: 11, des: 11, desember: 11,
};

const MS_PER_DAY = 86_400_000;
const EXCEL_EPOCH = Date.UTC(1899, 11, 30);
const EXCEL_ERRORS = new Set(['#N/A', '#REF!', '#VALUE!', '#DIV/0!', '#NAME?', '#NULL!', '#NUM!', '#SPILL!', '#CALC!']);

export type DateParseStatus = 'empty' | 'ok' | 'invalid' | 'excel-error';

export interface ParsedDate {
  date: Date | null;
  raw: string | null;
  status: DateParseStatus;
  hasTime: boolean;
}

export function isExcelError(value: string): boolean {
  return EXCEL_ERRORS.has(value.trim().toUpperCase());
}

export function utcDate(year: number, month0: number, day: number, h = 0, m = 0, s = 0): Date | null {
  if (!Number.isFinite(year) || year < 1900 || year > 2200) return null;
  const d = new Date(Date.UTC(year, month0, day, h, m, s));
  // Reject overflow such as 31 Feb.
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month0 || d.getUTCDate() !== day) return null;
  return d;
}

function expandYear(y: number): number {
  if (y >= 100) return y;
  return y < 70 ? 2000 + y : 1900 + y;
}

function fromExcelSerial(serial: number): { date: Date; hasTime: boolean } | null {
  if (!Number.isFinite(serial) || serial < 1 || serial > 2_958_465) return null;
  const ms = Math.round(serial * MS_PER_DAY);
  const date = new Date(EXCEL_EPOCH + ms);
  return { date, hasTime: serial % 1 !== 0 };
}

/**
 * Parse a workbook cell into a date. Accepts JS Dates (ExcelJS converts date cells),
 * Excel serial numbers and the text formats seen in the EOS workbook:
 *   "12 Jan 2027", "23-Nov-26", "2026-12-18 14:00:00.000", "31/01/2027" (day first).
 */
export function parseDateCell(value: unknown, keepTime = false): ParsedDate {
  if (value === null || value === undefined) return { date: null, raw: null, status: 'empty', hasTime: false };

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return { date: null, raw: String(value), status: 'invalid', hasTime: false };
    const hasTime = value.getUTCHours() + value.getUTCMinutes() + value.getUTCSeconds() > 0;
    const date = keepTime ? value : utcDate(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
    return { date, raw: hasTime ? toIsoDateTime(value) : toIsoDate(value), status: date ? 'ok' : 'invalid', hasTime };
  }

  if (typeof value === 'number') {
    const r = fromExcelSerial(value);
    if (!r) return { date: null, raw: String(value), status: 'invalid', hasTime: false };
    const date = keepTime ? r.date : utcDate(r.date.getUTCFullYear(), r.date.getUTCMonth(), r.date.getUTCDate());
    return { date, raw: String(value), status: 'ok', hasTime: r.hasTime };
  }

  const raw = String(value).trim();
  if (raw === '' || raw === '-') return { date: null, raw: raw || null, status: 'empty', hasTime: false };
  if (isExcelError(raw)) return { date: null, raw, status: 'excel-error', hasTime: false };

  const parsed = parseDateText(raw, keepTime);
  return parsed
    ? { date: parsed.date, raw, status: 'ok', hasTime: parsed.hasTime }
    : { date: null, raw, status: 'invalid', hasTime: false };
}

function parseDateText(text: string, keepTime: boolean): { date: Date; hasTime: boolean } | null {
  let m: RegExpMatchArray | null;

  // ISO: 2026-12-18, 2026-12-18 14:00, 2026-12-18T14:00:00.000
  m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?Z?$/);
  if (m) {
    const hasTime = m[4] !== undefined && (Number(m[4]) > 0 || Number(m[5]) > 0 || Number(m[6] ?? 0) > 0);
    const d = keepTime
      ? utcDate(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0))
      : utcDate(+m[1], +m[2] - 1, +m[3]);
    return d ? { date: d, hasTime } : null;
  }

  // 12 Jan 2027 | 23-Nov-26 | 3-Mar-27 | 12 Januari 2027
  m = text.match(/^(\d{1,2})[\s\-/.]+([A-Za-z]{3,9})[\s\-/.,]+(\d{2,4})$/);
  if (m) {
    const month = MONTHS[m[2].toLowerCase()];
    if (month === undefined) return null;
    const d = utcDate(expandYear(+m[3]), month, +m[1]);
    return d ? { date: d, hasTime: false } : null;
  }

  // Jan 12, 2027 | January 12 2027 | Oct 29, 2026 @ 05:20:17.000 (patching sheet's First Seen)
  m = text.match(/^([A-Za-z]{3,9})[\s\-.]+(\d{1,2}),?[\s\-.]+(\d{4})(?:\s*@?\s*(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/);
  if (m) {
    const month = MONTHS[m[1].toLowerCase()];
    if (month === undefined) return null;
    const hasTime = m[4] !== undefined && (Number(m[4]) > 0 || Number(m[5]) > 0 || Number(m[6] ?? 0) > 0);
    if (m[4] !== undefined && (+m[4] > 23 || +m[5] > 59 || +(m[6] ?? 0) > 59)) return null;
    const d = keepTime ? utcDate(+m[3], month, +m[2], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)) : utcDate(+m[3], month, +m[2]);
    return d ? { date: d, hasTime } : null;
  }

  // 31/01/2027 or 31-01-27: day first (Indonesian convention).
  m = text.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})$/);
  if (m) {
    const d = utcDate(expandYear(+m[3]), +m[2] - 1, +m[1]);
    return d ? { date: d, hasTime: false } : null;
  }

  return null;
}

export function toIsoDate(d: Date | null | undefined): string | null {
  if (!d) return null;
  return d.toISOString().slice(0, 10);
}

export function toIsoDateTime(d: Date): string {
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

const DISPLAY_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "12 Jan 2027" — the display format used throughout the workbook. */
export function formatDisplayDate(d: Date | null | undefined): string {
  if (!d) return '';
  return `${d.getUTCDate()} ${DISPLAY_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Today's calendar date in the configured time zone, as 00:00 UTC. */
export function todayUtc(timeZone = process.env.APP_TIMEZONE || 'Asia/Jakarta', now = new Date()): Date {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const [y, m, d] = parts.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDaysUtc(d: Date, days: number): Date {
  return new Date(d.getTime() + days * MS_PER_DAY);
}

/** Add calendar months, clamping to the last day of the target month. */
export function addMonthsUtc(d: Date, months: number): Date {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + months;
  const target = new Date(Date.UTC(y, m, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(d.getUTCDate(), lastDay)));
}

export function diffDays(later: Date, earlier: Date): number {
  return Math.round((later.getTime() - earlier.getTime()) / MS_PER_DAY);
}

export function quarterOf(d: Date): number {
  return Math.floor(d.getUTCMonth() / 3) + 1;
}

/**
 * Workbook quarter label "27-Q1" (two-digit year, quarter), as the OS sheet's Q EOES and
 * Q Penyelesaian columns derive it from EOS_EOES_OS and Timeline (decided 2026-11-25).
 */
export function quarterLabelOf(d: Date | null | undefined): string | null {
  return d ? `${String(d.getUTCFullYear()).slice(2)}-Q${quarterOf(d)}` : null;
}

/**
 * Snapshot headers carry their date as DDMMYY, e.g. "Backup Summary Status per 170626"
 * means 17 June 2026.
 */
export function parseSnapshotHeader(header: string): { date: Date; label: string } | null {
  const m = header.trim().match(/^(.*?)\s+per\s+(\d{2})(\d{2})(\d{2})$/i);
  if (!m) return null;
  const date = utcDate(2000 + +m[4], +m[3] - 1, +m[2]);
  return date ? { date, label: m[1].trim() } : null;
}
