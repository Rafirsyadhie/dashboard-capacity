import { Check, ChevronDown } from 'lucide-react';
import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Input } from '@/components/ui/input';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

interface Props {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  maxLength?: number;
  invalid?: boolean;
  placeholder?: string;
}

/**
 * Combo box (2026-12-01): free text like any input, plus a dropdown of known values. Typing
 * narrows the list; the chevron, Alt+↓ or ↓ opens it; ↑ ↓ Enter pick; Esc closes.
 */
export function ComboInput({ id, value, onChange, options, maxLength, invalid, placeholder }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapper = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  // The whole list when the box is empty or already holds one of the values (so another can be picked).
  const shown = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q || options.some((o) => o.toLowerCase() === q)) return options;
    return options.filter((o) => o.toLowerCase().includes(q));
  }, [options, value]);

  function show() {
    setOpen(true);
    setActive(-1);
  }
  function pick(v: string) {
    onChange(v);
    setOpen(false);
    input.current?.focus();
  }
  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return show();
      if (!shown.length) return;
      setActive((i) => (e.key === 'ArrowDown' ? (i + 1) % shown.length : (i <= 0 ? shown.length : i) - 1));
    } else if (e.key === 'Enter' && open && active >= 0 && shown[active]) {
      e.preventDefault();
      pick(shown[active]);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <Popover open={open && shown.length > 0} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div ref={wrapper} className="relative">
          <Input
            ref={input}
            id={id}
            value={value}
            maxLength={maxLength}
            placeholder={placeholder}
            autoComplete="off"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
            aria-invalid={invalid || undefined}
            className="pr-9"
            onChange={(e) => {
              onChange(e.target.value);
              show();
            }}
            onKeyDown={onKeyDown}
            onBlur={(e) => {
              if (!wrapper.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
            }}
          />
          <button
            type="button"
            tabIndex={-1}
            aria-label="Show choices"
            disabled={options.length === 0}
            className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (open) setOpen(false);
              else show();
              input.current?.focus();
            }}
          >
            <ChevronDown className="size-4" />
          </button>
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        className="max-h-60 w-(--radix-popover-trigger-width) overflow-y-auto p-1 scrollbar-thin"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => {
          if (wrapper.current?.contains(e.target as Node)) e.preventDefault();
        }}
      >
        <ul id={listId} role="listbox">
          {shown.map((o, i) => (
            <li
              key={o}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={o === value}
              className={cn('flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm', i === active ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60')}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(o)}
            >
              <Check className={cn('size-3.5 shrink-0', o === value ? 'opacity-100' : 'opacity-0')} />
              <span className="truncate">{o}</span>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
