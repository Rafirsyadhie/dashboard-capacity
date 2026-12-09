import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { MITIGATION_LABEL, STATUS_LABEL } from './format';

/**
 * Dropdown lists (Settings → Dropdown lists, 2026-12-09): the choices for Status and Tindak Lanjut of
 * EOS and Patching, read the same way as on the server (case and spacing ignored, "also read as"
 * words included). A value that matches nothing is "not in the list".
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

/** { kind: 'blank' | 'option' | 'unknown', option? } for a value of a list. */
export function resolveChoice(list, value) {
  const v = value === null || value === undefined ? '' : String(value).replace(/\s+/g, ' ').trim();
  if (!v) return { kind: 'blank' };
  if (!list) return { kind: 'unknown' };
  const k = normValue(v);
  const option = list.options.find((o) => normValue(o.label) === k) ?? list.options.find((o) => o.aliases.some((a) => normValue(a.value) === k));
  if (option) return { kind: 'option', option };
  if (list.blank.some((b) => normValue(b.value) === k)) return { kind: 'blank' };
  return { kind: 'unknown' };
}

/** What a standard value is called in the app. */
export function countsAsLabel(listKey, countsAs) {
  if (!countsAs) return '';
  return listKey.endsWith('TINDAK_LANJUT') ? MITIGATION_LABEL[countsAs] : STATUS_LABEL[countsAs];
}

export const LIST_TITLE = { STATUS: 'Status', TINDAK_LANJUT: 'Tindak Lanjut' };
