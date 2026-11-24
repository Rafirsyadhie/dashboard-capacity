import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { FilterOption } from '@/lib/types';
import { cn } from '@/lib/utils';

export const EMPTY_TOKEN = '__EMPTY__';

interface Props {
  label: string;
  options: FilterOption[];
  value: string[];
  onChange: (value: string[]) => void;
  /** Offer a "(blank)" choice for records where the field is empty. Options may carry their own EMPTY_TOKEN entry (with a count). */
  allowEmpty?: boolean;
  className?: string;
  loading?: boolean;
}

export function MultiSelect({ label, options, value, onChange, allowEmpty, className, loading }: Props) {
  const [open, setOpen] = useState(false);
  const selected = new Set(value);
  const withoutBlank = options.filter((o) => o.value !== EMPTY_TOKEN);
  const blank = options.find((o) => o.value === EMPTY_TOKEN) ?? { value: EMPTY_TOKEN, label: '(blank)', count: NaN };
  const all = allowEmpty ? [...withoutBlank, blank] : withoutBlank;
  const toggle = (v: string) => {
    const next = new Set(selected);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    onChange([...next]);
  };
  const summary =
    value.length === 0 ? null : value.length === 1 ? (all.find((o) => o.value === value[0])?.label ?? value[0]) : `${value.length} selected`;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          role="combobox"
          aria-expanded={open}
          className={cn('h-8 max-w-56 justify-between gap-1.5 bg-card px-2.5 font-normal', value.length > 0 && 'border-primary/40 bg-accent text-accent-foreground', className)}
        >
          <span className="truncate">
            <span className={cn(value.length > 0 && 'text-muted-foreground')}>{label}</span>
            {summary && <span className="ml-1 font-medium">{summary}</span>}
          </span>
          <ChevronDown className="size-3.5 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start">
        <Command>
          {all.length > 7 && <CommandInput placeholder={`Search ${label.toLowerCase()}…`} className="h-9" />}
          <CommandList className="max-h-72 scrollbar-thin">
            <CommandEmpty>{loading ? 'Loading…' : 'No matching values.'}</CommandEmpty>
            <CommandGroup>
              {all.map((o) => {
                const isOn = selected.has(o.value);
                return (
                  <CommandItem key={o.value} value={`${o.label} ${o.value}`} onSelect={() => toggle(o.value)} className="gap-2">
                    <span
                      className={cn(
                        'flex size-4 shrink-0 items-center justify-center rounded-[4px] border',
                        isOn ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card',
                      )}
                    >
                      {isOn && <Check className="size-3" strokeWidth={3} />}
                    </span>
                    <span className={cn('flex-1 truncate', o.value === EMPTY_TOKEN && 'italic text-muted-foreground')}>{o.label}</span>
                    {Number.isFinite(o.count) && <span className="num text-xs text-muted-foreground">{o.count.toLocaleString('en-US')}</span>}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
          {value.length > 0 && (
            <div className="border-t p-1">
              <Button variant="ghost" size="sm" className="h-7 w-full justify-center text-xs" onClick={() => onChange([])}>
                Clear selection
              </Button>
            </div>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
