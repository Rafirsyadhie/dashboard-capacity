/**
 * Filter options that follow the other filters (2026-12-09): each filter lists only the values
 * found in the rows matching every *other* active filter. Its own selection is left out, so more
 * values of the same filter can still be added.
 */

const EMPTY_TOKEN = '__EMPTY__';

/**
 * Options from `SELECT … AS v, [… AS label,] COUNT(*) AS n` rows. A selected value that the other
 * filters left out is kept with count 0, so it still shows (and can be cleared) in the filter.
 */
export function facetOptions(rows, selected = [], labelOf = (v) => v) {
  const out = rows
    .filter((r) => r.v !== null && r.v !== '')
    .map((r) => ({ value: String(r.v), label: String(r.label ?? r.v), count: Number(r.n) }));
  const have = new Set(out.map((o) => o.value));
  for (const s of selected) {
    const v = String(s);
    if (v === EMPTY_TOKEN || have.has(v)) continue;
    have.add(v);
    out.push({ value: v, label: labelOf(v), count: 0 });
  }
  return out;
}

/** Numeric options (years) in number order, including kept selections. */
export const byNumber = (options) => options.sort((x, y) => Number(x.value) - Number(y.value));

/** Cache key part for a parsed filter set (dates become ISO strings). */
export const filterKey = (f) => JSON.stringify(f);
