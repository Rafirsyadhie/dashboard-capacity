import { Prisma } from '@prisma/client';

/**
 * Small SQL helpers for PostgreSQL raw queries (Prisma.sql). Values are always bound
 * parameters, never concatenated into the SQL text.
 */

/** A search value as a LIKE / ILIKE pattern that matches it anywhere ("%value%"), with %, _ and \ escaped. */
export const escapeLike = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/**
 * Sort position of `expr` in a fixed list of values (1, 2, …), 0 when it is not in the list
 * (like MySQL's FIELD(); case is ignored, as it was there).
 */
export function fieldOrderSql(expr: Prisma.Sql, values: readonly string[]): Prisma.Sql {
  const lowered = values.map((v) => v.toLowerCase());
  return Prisma.sql`COALESCE(array_position(ARRAY[${Prisma.join(lowered)}]::text[], LOWER((${expr})::text)), 0)`;
}

/** A JS Date bound as a calendar date (dates are UTC midnight; the session time zone is UTC). */
export const dateParam = (d: Date) => Prisma.sql`${d}::date`;
