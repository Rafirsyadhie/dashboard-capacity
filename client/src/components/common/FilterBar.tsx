import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { filtersFor, PRIMARY_FILTERS, type FilterDef, type FilterState } from '@/lib/filters';
import { formatDate, type Category } from '@/lib/format';
import type { FilterOptions } from '@/lib/types';
import { EMPTY_TOKEN, MultiSelect } from './MultiSelect';

interface Props {
  category: Category | null;
  filters: FilterState;
  options: FilterOptions | undefined;
  optionsLoading?: boolean;
  searchPlaceholder: string;
  total?: number;
  actions?: ReactNode;
  /** Restrict to these filter keys (e.g. the dashboard uses a smaller set). */
  only?: string[];
  /** Another filter catalog (e.g. the inventory); defaults to the EOS record filters. */
  defs?: FilterDef[];
  primaryKeys?: string[];
  /** Show the EOS date range in "All filters" (EOS records only). */
  dateRange?: boolean;
  noun?: { one: string; many: string };
}

function optionsFor(def: FilterDef, options: FilterOptions | undefined) {
  return def.staticOptions ?? options?.[def.key] ?? [];
}

export function FilterBar({ category, filters, options, optionsLoading, searchPlaceholder, total, actions, only, defs: customDefs, primaryKeys: customPrimary, dateRange = true, noun = { one: 'record', many: 'records' } }: Props) {
  const [search, setSearch] = useState(filters.q);
  const [sheetOpen, setSheetOpen] = useState(false);
  const defs = (customDefs ?? filtersFor(category)).filter((d) => !only || only.includes(d.key));
  const primaryKeys = (customPrimary ?? PRIMARY_FILTERS[category ?? 'ALL']).filter((k) => defs.some((d) => d.key === k));
  const primary = primaryKeys.map((k) => defs.find((d) => d.key === k)!);

  // Debounced search so typing does not fire a request per keystroke. The input only
  // follows the URL when the URL changed from elsewhere (chip removed, back/forward).
  const pushed = useRef(filters.q);
  useEffect(() => {
    if (filters.q !== pushed.current) {
      pushed.current = filters.q;
      setSearch(filters.q);
    }
  }, [filters.q]);
  const { setScalar } = filters;
  useEffect(() => {
    const next = search.trim();
    if (next === pushed.current) return;
    const t = setTimeout(() => {
      pushed.current = next;
      setScalar('q', next);
    }, 300);
    return () => clearTimeout(t);
  }, [search, setScalar]);

  const secondaryActive = defs.filter((d) => !primaryKeys.includes(d.key)).reduce((n, d) => n + (filters.multi[d.key]?.length ?? 0), 0) + (filters.eosFrom ? 1 : 0) + (filters.eosTo ? 1 : 0);

  const chips: { key: string; label: string; onRemove: () => void }[] = [];
  for (const d of defs) {
    for (const v of filters.multi[d.key] ?? []) {
      const opt = optionsFor(d, options).find((o) => o.value === v);
      chips.push({
        key: `${d.key}:${v}`,
        label: `${d.label}: ${v === EMPTY_TOKEN ? '(blank)' : (opt?.label ?? v)}`,
        onRemove: () => filters.setMulti(d.key, (filters.multi[d.key] ?? []).filter((x) => x !== v)),
      });
    }
  }
  if (filters.eosFrom) chips.push({ key: 'eosFrom', label: `EOS from ${formatDate(filters.eosFrom)}`, onRemove: () => filters.setScalar('eosFrom', '') });
  if (filters.eosTo) chips.push({ key: 'eosTo', label: `EOS until ${formatDate(filters.eosTo)}`, onRemove: () => filters.setScalar('eosTo', '') });
  if (filters.q) chips.push({ key: 'q', label: `Search: "${filters.q}"`, onRemove: () => filters.setScalar('q', '') });

  const groups = [...new Set(defs.map((d) => d.group))];

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={`Search ${noun.many}`}
            className="h-8 bg-card pl-8"
          />
        </div>
        {primary.map((d) => (
          <MultiSelect
            key={d.key}
            label={d.label}
            options={optionsFor(d, options)}
            value={filters.multi[d.key] ?? []}
            onChange={(v) => filters.setMulti(d.key, v)}
            allowEmpty={d.allowEmpty}
            loading={optionsLoading}
          />
        ))}
        <Button variant="outline" size="sm" className="h-8 bg-card" onClick={() => setSheetOpen(true)}>
          <SlidersHorizontal />
          All filters
          {secondaryActive > 0 && <span className="num rounded-sm bg-primary px-1 text-[11px] leading-4 text-primary-foreground">{secondaryActive}</span>}
        </Button>
      </div>

      {(total !== undefined || chips.length > 0 || actions) && (
      <div className="flex min-h-8 flex-wrap items-center gap-1.5 text-sm">
        {total !== undefined && (
          <span className="num mr-1 text-muted-foreground">
            <span className="font-medium text-foreground">{total.toLocaleString('en-US')}</span> {total === 1 ? noun.one : noun.many}
            {filters.activeCount > 0 ? ' match' : ''}
          </span>
        )}
        {chips.map((c) => (
          <span key={c.key} className="inline-flex max-w-80 items-center gap-1 rounded-sm border bg-card py-0.5 pl-2 pr-0.5 text-xs">
            <span className="truncate">{c.label}</span>
            <button type="button" onClick={c.onRemove} className="rounded-sm p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`Remove filter ${c.label}`}>
              <X className="size-3" />
            </button>
          </span>
        ))}
        {filters.activeCount > 0 && (
          <Button variant="ghost" size="xs" className="text-muted-foreground" onClick={filters.clearAll}>
            Clear all filters
          </Button>
        )}
        {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
      </div>
      )}

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="w-full gap-0 sm:max-w-md">
          <SheetHeader className="border-b">
            <SheetTitle>All filters</SheetTitle>
            <SheetDescription>Filters combine with each other. Results update as you choose.</SheetDescription>
          </SheetHeader>
          <div className="flex-1 space-y-6 overflow-y-auto p-4 scrollbar-thin">
            {dateRange && <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">EOS date range</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="eosFrom" className="text-xs font-normal text-muted-foreground">From</Label>
                  <Input id="eosFrom" type="date" value={filters.eosFrom} onChange={(e) => filters.setScalar('eosFrom', e.target.value)} className="h-8" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="eosTo" className="text-xs font-normal text-muted-foreground">Until</Label>
                  <Input id="eosTo" type="date" value={filters.eosTo} onChange={(e) => filters.setScalar('eosTo', e.target.value)} className="h-8" />
                </div>
              </div>
            </section>}
            {groups.map((g) => (
              <section key={g}>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g}</h3>
                <div className="flex flex-wrap gap-2">
                  {defs
                    .filter((d) => d.group === g)
                    .map((d) => (
                      <MultiSelect
                        key={d.key}
                        label={d.label}
                        options={optionsFor(d, options)}
                        value={filters.multi[d.key] ?? []}
                        onChange={(v) => filters.setMulti(d.key, v)}
                        allowEmpty={d.allowEmpty}
                        loading={optionsLoading}
                      />
                    ))}
                </div>
              </section>
            ))}
          </div>
          <SheetFooter className="flex-row justify-between border-t">
            <Button variant="ghost" onClick={filters.clearAll} disabled={filters.activeCount === 0}>
              Clear all filters
            </Button>
            <Button onClick={() => setSheetOpen(false)}>
              Show {total !== undefined ? total.toLocaleString('en-US') : ''} {noun.many}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
