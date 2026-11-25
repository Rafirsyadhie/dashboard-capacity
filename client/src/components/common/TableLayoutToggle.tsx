import { Rows3, Sheet } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

export type TableLayout = 'compact' | 'sheet';

const STORAGE_KEY = 'table-layout';

/**
 * Compact (the Follow-up Management look, the default) or Sheet (every workbook column, as in
 * Excel). Remembered in this browser for the EOS and Patching pages.
 */
export function useTableLayout(): [TableLayout, (v: TableLayout) => void] {
  const [layout, setLayout] = useState<TableLayout>(() => (localStorage.getItem(STORAGE_KEY) === 'sheet' ? 'sheet' : 'compact'));
  const set = (v: TableLayout) => {
    localStorage.setItem(STORAGE_KEY, v);
    setLayout(v);
  };
  return [layout, set];
}

const OPTIONS: { value: TableLayout; label: string; icon: typeof Rows3; hint: string }[] = [
  { value: 'compact', label: 'Compact', icon: Rows3, hint: 'Summary columns, like Follow-up Management' },
  { value: 'sheet', label: 'Sheet', icon: Sheet, hint: 'Every column of the sheet, in its order' },
];

export function TableLayoutToggle({ value, onChange }: { value: TableLayout; onChange: (v: TableLayout) => void }) {
  return (
    <div role="radiogroup" aria-label="Table layout" className="hidden h-8 items-center rounded-md border bg-background p-0.5 md:inline-flex">
      {OPTIONS.map((o) => {
        const selected = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            title={o.hint}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex h-full items-center gap-1.5 rounded-[5px] px-2.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50',
              selected ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <o.icon className="size-3.5" aria-hidden />
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
