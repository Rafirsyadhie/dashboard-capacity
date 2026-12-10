import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { MITIGATION_LABEL, STATUS_LABEL } from './format';

/**
 * Dropdown lists (Settings → Dropdown lists, 2026-12-09): the choices for Status and Tindak Lanjut of
 * EOS and Patching, read the same way as on the server (case and spacing ignored, "also read as"
 * words included). A value that matches nothing is "not in the list".
 * Status: Done is stored with the Tindak Lanjut ("Done Upgrade", 2026-12-10), so a value that starts
 * with a Done choice's name or word and a space reads as that choice.
 */
export function useDropdowns(enabled = true) {
  return useQuery({
    queryKey: ['dropdowns'],
    queryFn: () => api.get('/settings/dropdowns'),
    enabled,
    staleTime: 60_000,
    select: (d) => Object.fromEntries(d.lists.map((l) => [l.key, l])),
  });
}

export const normValue = (v) => String(v).replace(/\s+/g, ' ').trim().toLowerCase();

/** { kind: 'blank' | 'option' | 'unknown', option?, suffix? } for a value of a list. */
export function resolveChoice(list, value) {
  const v = value === null || value === undefined ? '' : String(value).replace(/\s+/g, ' ').trim();
  if (!v) return { kind: 'blank' };
  if (!list) return { kind: 'unknown' };
  const k = normValue(v);
  const option = list.options.find((o) => normValue(o.label) === k) ?? list.options.find((o) => o.aliases.some((a) => normValue(a.value) === k));
  if (option) return { kind: 'option', option };
  if (list.blank.some((b) => normValue(b.value) === k)) return { kind: 'blank' };
  if (list.tindakLanjut) {
    const prefixes = list.options
      .filter((o) => o.countsAs === 'COMPLETED')
      .flatMap((o) => [o.label, ...o.aliases.map((a) => a.value)].map((w) => [normValue(w), o]))
      .sort((a, b) => b[0].length - a[0].length);
    const hit = prefixes.find(([p]) => k.startsWith(`${p} `));
    if (hit) return { kind: 'option', option: hit[1], suffix: v.slice(hit[0].length).trim() };
  }
  return { kind: 'unknown' };
}

/** What a Done Status is saved as with this Tindak Lanjut: "Done Upgrade" (plain "Done" without one). */
export function doneText(statusList, tlList, statusValue, tlValue) {
  const r = resolveChoice(statusList, statusValue);
  if (r.kind !== 'option') return null;
  const t = resolveChoice(tlList, tlValue);
  const tl = t.kind === 'option' ? t.option.label : t.kind === 'unknown' ? String(tlValue).replace(/\s+/g, ' ').trim() : null;
  const suffix = tl ?? (r.suffix || null);
  return suffix ? `${r.option.label} ${suffix}` : r.option.label;
}

/** What a standard value is called in the app. */
export function countsAsLabel(listKey, countsAs) {
  if (!countsAs) return '';
  return listKey.endsWith('TINDAK_LANJUT') ? MITIGATION_LABEL[countsAs] : STATUS_LABEL[countsAs];
}

export const LIST_TITLE = { STATUS: 'Status', TINDAK_LANJUT: 'Tindak Lanjut' };
