import { useSearchParams } from 'react-router';
import { cn } from '@/lib/utils';

export interface ViewTab {
  key: string;
  label: string;
  /** Tabs whose count turns red while not selected (e.g. Timeline missed). */
  alert?: boolean;
}

/**
 * Tab row of the EOS and Patching pages: a label with its count, the selected tab underlined.
 * Counts come from the page (they respect the filters but not the tab itself).
 */
export function ViewTabs({ tabs, active, counts, onChange, label }: { tabs: readonly ViewTab[]; active: string; counts: Record<string, number> | undefined; onChange: (key: string) => void; label: string }) {
  return (
    // No scrollbar (it showed up for a 1px overflow): the baseline is an inset shadow the selected tab's
    // underline covers, vertical overflow is hidden, and on narrow screens the row still swipes sideways.
    <div
      className="mb-3 flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--border)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      role="tablist"
      aria-label={label}
    >
      {tabs.map((v) => {
        const n = counts?.[v.key];
        const selected = active === v.key;
        return (
          <button
            key={v.key}
            role="tab"
            aria-selected={selected}
            type="button"
            onClick={() => onChange(v.key)}
            className={cn(
              'flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
              selected ? 'border-primary font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {v.label}
            {n !== undefined && (
              <span className={cn('num rounded-sm px-1 text-xs', selected ? 'bg-primary text-primary-foreground' : 'bg-muted', v.alert && n > 0 && !selected && 'bg-st-overdue-soft text-st-overdue')}>
                {n.toLocaleString('en-US')}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** The selected tab, kept in the URL as `param` ("all" = absent); changing it goes back to page 1. */
export function useUrlTab<K extends string>(keys: readonly K[], param: string): [K, (key: string) => void] {
  const [sp, setSp] = useSearchParams();
  const raw = sp.get(param);
  const active = (keys.find((k) => k === raw) ?? keys[0]) as K;
  const set = (key: string) =>
    setSp(
      (prev) => {
        const n = new URLSearchParams(prev);
        if (key === keys[0]) n.delete(param);
        else n.set(param, key);
        n.delete('page');
        return n;
      },
      { replace: true },
    );
  return [active, set];
}
