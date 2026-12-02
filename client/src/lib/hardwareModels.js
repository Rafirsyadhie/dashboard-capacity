/**
 * Hardware model reference (decided 2026-11-26): the EOS of a hardware unit follows its model.
 * Same normalisation as the server (server/src/lib/text.js normKey), so the form can tell
 * whether a typed model has a reference entry.
 */
export function hwModelKey(model) {
  const c = (model ?? '').replace(/\s+/g, ' ').trim();
  if (!c) return null;
  return c
    .toLowerCase()
    .replace(/\s*([?/(),:'-])\s*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 150);
}
