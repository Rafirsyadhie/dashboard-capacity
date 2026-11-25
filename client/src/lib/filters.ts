import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { MITIGATION_LABEL, PHASE_LABEL, PRIORITY_LABEL, STATUS_LABEL, type Category } from './format';
import type { FilterOption } from './types';

export interface FilterDef {
  key: string;
  label: string;
  group: 'Ownership' | 'EOS lifecycle' | 'Follow-up' | 'Infrastructure' | 'Operating system' | 'Database' | 'Server' | 'Hardware' | 'Finding' | 'SLA';
  categories?: Category[];
  staticOptions?: FilterOption[];
  allowEmpty?: boolean;
}

const opts = (rec: Record<string, string>): FilterOption[] => Object.entries(rec).map(([value, label]) => ({ value, label, count: NaN }));

export const FILTERS: FilterDef[] = [
  { key: 'application', label: 'Application', group: 'Ownership', allowEmpty: true },
  { key: 'criticality', label: 'Criticality', group: 'Ownership', allowEmpty: true },
  { key: 'supportGroup', label: 'Support group', group: 'Ownership', allowEmpty: true },
  { key: 'pic', label: 'PIC', group: 'Ownership', allowEmpty: true },
  { key: 'systemEnvironment', label: 'System environment', group: 'Ownership', allowEmpty: true },
  { key: 'eosYear', label: 'EOS year', group: 'EOS lifecycle', allowEmpty: true },
  { key: 'eosQuarter', label: 'EOS quarter', group: 'EOS lifecycle', staticOptions: opts({ '1': 'Q1', '2': 'Q2', '3': 'Q3', '4': 'Q4' }) },
  { key: 'phase', label: 'Phase', group: 'EOS lifecycle', staticOptions: opts(PHASE_LABEL) },
  { key: 'kategoriNotaTahun', label: 'Kategori Nota Tahun', group: 'EOS lifecycle', allowEmpty: true },
  { key: 'eosNearStatus', label: 'EOES/Near status', group: 'EOS lifecycle', allowEmpty: true },
  { key: 'priority', label: 'Priority', group: 'Follow-up', staticOptions: opts(PRIORITY_LABEL) },
  { key: 'mitigationType', label: 'Mitigation', group: 'Follow-up', staticOptions: opts(MITIGATION_LABEL) },
  {
    key: 'actionStatus',
    label: 'Action status',
    group: 'Follow-up',
    staticOptions: opts(Object.fromEntries(Object.entries(STATUS_LABEL).filter(([k]) => k !== 'UNMAPPED'))),
  },
  { key: 'escalationTrigger', label: 'Escalation trigger', group: 'Follow-up', allowEmpty: true },
  { key: 'serverLocation', label: 'Server location', group: 'Infrastructure', allowEmpty: true },
  { key: 'environment', label: 'Environment', group: 'Infrastructure', categories: ['OS', 'HW'], allowEmpty: true },
  { key: 'networkType', label: 'Network type', group: 'Infrastructure', categories: ['OS'], allowEmpty: true },
  { key: 'hardwareVendor', label: 'Hardware vendor', group: 'Infrastructure', categories: ['OS', 'HW'], allowEmpty: true },
  { key: 'hardwareModel', label: 'Hardware model', group: 'Infrastructure', categories: ['OS', 'HW'], allowEmpty: true },
  { key: 'osName', label: 'OS name', group: 'Operating system', categories: ['OS'] },
  { key: 'osVersion', label: 'OS version', group: 'Operating system', categories: ['OS'] },
  { key: 'osNormalized', label: 'OS (full)', group: 'Operating system', categories: ['OS'] },
  { key: 'eosAction', label: 'EOS_Action', group: 'Operating system', categories: ['OS'], allowEmpty: true },
  { key: 'dbTechnology', label: 'DB technology', group: 'Database', categories: ['DB'] },
  { key: 'dbVersion', label: 'DB version', group: 'Database', categories: ['DB'] },
];

/**
 * Filters shown next to the search box; the rest are under "All filters". The EOS pages keep
 * four, in the order of the Compact table (the tabs already cover the action status).
 */
export const PRIMARY_FILTERS: Record<Category | 'ALL', string[]> = {
  OS: ['priority', 'application', 'osName', 'eosYear'],
  DB: ['priority', 'application', 'dbTechnology', 'eosYear'],
  HW: ['priority', 'application', 'hardwareVendor', 'eosYear'],
  ALL: ['application', 'criticality', 'eosYear', 'priority', 'actionStatus'],
};

export function filtersFor(category: Category | null): FilterDef[] {
  return FILTERS.filter((f) => !category || !f.categories || f.categories.includes(category));
}

const MULTI_KEYS = FILTERS.map((f) => f.key);
const SCALAR_KEYS = ['q', 'eosFrom', 'eosTo'];
const PAGING_KEYS = ['page', 'pageSize', 'sort', 'dir'];

export interface FilterState {
  multi: Record<string, string[]>;
  q: string;
  eosFrom: string;
  eosTo: string;
  page: number;
  pageSize: number;
  sort: string | null;
  dir: 'asc' | 'desc' | null;
  activeCount: number;
  /** Query parameters for the API (filters only, no paging). */
  apiParams: Record<string, string | string[]>;
  setMulti: (key: string, values: string[]) => void;
  setScalar: (key: 'q' | 'eosFrom' | 'eosTo', value: string) => void;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
  toggleSort: (key: string) => void;
  clearAll: () => void;
  searchString: string;
}

/**
 * Filters live in the URL (shareable, back/forward friendly) and are remembered per
 * page in sessionStorage, so returning to a monitoring page restores the last view.
 */
export function useUrlFilters(storageKey: string, defaults: { sort?: string; pageSize?: number } = {}, multiKeys: string[] = MULTI_KEYS): FilterState {
  const [sp, setSp] = useSearchParams();
  const restored = useRef(false);

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    if ([...sp.keys()].length === 0) {
      const saved = sessionStorage.getItem(`filters:${storageKey}`);
      if (saved) setSp(new URLSearchParams(saved), { replace: true });
    }
  }, [sp, setSp, storageKey]);

  useEffect(() => {
    sessionStorage.setItem(`filters:${storageKey}`, sp.toString());
  }, [sp, storageKey]);

  const update = useCallback(
    (mutate: (p: URLSearchParams) => void, resetPage = true) => {
      setSp(
        (prev) => {
          const next = new URLSearchParams(prev);
          mutate(next);
          if (resetPage) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setSp],
  );

  return useMemo(() => {
    const multi: Record<string, string[]> = {};
    for (const k of multiKeys) {
      const v = sp.getAll(k);
      if (v.length) multi[k] = v;
    }
    const q = sp.get('q') ?? '';
    const eosFrom = sp.get('eosFrom') ?? '';
    const eosTo = sp.get('eosTo') ?? '';
    const apiParams: Record<string, string | string[]> = { ...multi };
    if (q) apiParams.q = q;
    if (eosFrom) apiParams.eosFrom = eosFrom;
    if (eosTo) apiParams.eosTo = eosTo;
    const activeCount = Object.values(multi).reduce((n, v) => n + v.length, 0) + (q ? 1 : 0) + (eosFrom ? 1 : 0) + (eosTo ? 1 : 0);
    const dirParam = sp.get('dir');

    return {
      multi,
      q,
      eosFrom,
      eosTo,
      page: Math.max(1, Number(sp.get('page')) || 1),
      pageSize: Number(sp.get('pageSize')) || defaults.pageSize || 25,
      sort: sp.get('sort') ?? defaults.sort ?? null,
      dir: dirParam === 'asc' || dirParam === 'desc' ? dirParam : null,
      activeCount,
      apiParams,
      searchString: sp.toString(),
      setMulti: (key, values) =>
        update((p) => {
          p.delete(key);
          values.forEach((v) => p.append(key, v));
        }),
      setScalar: (key, value) =>
        update((p) => {
          if (value) p.set(key, value);
          else p.delete(key);
        }),
      setPage: (page) => update((p) => (page > 1 ? p.set('page', String(page)) : p.delete('page')), false),
      setPageSize: (size) => update((p) => p.set('pageSize', String(size))),
      toggleSort: (key) =>
        update((p) => {
          const current = p.get('sort') ?? defaults.sort;
          const currentDir = p.get('dir');
          if (current === key) p.set('dir', currentDir === 'desc' ? 'asc' : 'desc');
          else {
            p.set('sort', key);
            p.set('dir', key === 'priority' || key === 'updatedAt' ? 'desc' : 'asc');
          }
        }, false),
      clearAll: () =>
        update((p) => {
          [...multiKeys, ...SCALAR_KEYS].forEach((k) => p.delete(k));
        }),
    };
  }, [sp, update, defaults.pageSize, defaults.sort, multiKeys]);
}

export { PAGING_KEYS };
