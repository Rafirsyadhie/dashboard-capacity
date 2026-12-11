import { Prisma } from '@prisma/client';

/**
 * Small SQL helpers for PostgreSQL raw queries (Prisma.sql). Values are always bound
 * parameters, never concatenated into the SQL text.
 */

/** A search value as a LIKE / ILIKE pattern that matches it anywhere ("%value%"), with %, _ and \ escaped. */
export const escapeLike = (s) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/**
 * Sort position of `expr` in a fixed list of values (1, 2, …), 0 when it is not in the list
 * (like MySQL's FIELD(); case is ignored, as it was there).
 */
export function fieldOrderSql(expr, values) {
  const lowered = values.map((v) => v.toLowerCase());
  return Prisma.sql`COALESCE(array_position(ARRAY[${Prisma.join(lowered)}]::text[], LOWER((${expr})::text)), 0)`;
}

/** A JS Date bound as a calendar date (dates are UTC midnight; the session time zone is UTC). */
export const dateParam = (d) => Prisma.sql`${d}::date`;

/**
 * SQL twin of normKey(clean(value)) from lib/text.js: case ignored, runs of spaces made one, no
 * spaces around ? / ( ) , : ' -. An empty value gives ''. Tests check it against the JS version.
 */
export function normKeySql(expr) {
  const cleaned = Prisma.sql`LOWER(BTRIM(REGEXP_REPLACE((${expr})::text, ${'\\s+'}, ' ', 'g')))`;
  const tight = Prisma.sql`REGEXP_REPLACE(${cleaned}, ${"\\s*([?/(),:'-])\\s*"}, ${'\\1'}, 'g')`;
  return Prisma.sql`BTRIM(REGEXP_REPLACE(${tight}, ${'\\s+'}, ' ', 'g'))`;
}
