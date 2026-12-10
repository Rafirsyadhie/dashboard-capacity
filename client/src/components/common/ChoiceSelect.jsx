import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { resolveChoice } from '@/lib/dropdowns';
import { cn } from '@/lib/utils';

const BLANK = '__blank__';

/**
 * A dropdown of one list's choices (Settings → Dropdown lists, 2026-12-09), with a blank choice.
 * A stored value that is not in the list stays selectable as it is, marked "not in list", so
 * saving the form without touching it keeps it. `unavailable(option)` gives the reason a choice
 * cannot be picked yet (shown next to it), or null.
 */
export function ChoiceSelect({ id, list, value, onChange, disabled, invalid, unavailable }) {
  const r = resolveChoice(list, value);
  const current = r.kind === 'option' ? r.option.label : r.kind === 'unknown' ? value.trim() : BLANK;
  return (
    <Select value={current} onValueChange={(v) => onChange(v === BLANK ? '' : v)} disabled={disabled || !list}>
      <SelectTrigger id={id} className="w-full" aria-invalid={invalid || undefined}>
        <SelectValue placeholder="Loading…" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={BLANK}>
          <span className="text-muted-foreground">(blank)</span>
        </SelectItem>
        {list?.options.map((o) => {
          // The stored value stays selectable, so an untouched form keeps it.
          const reason = o.label === current ? null : (unavailable?.(o) ?? null);
          return (
            <SelectItem key={o.id} value={o.label} disabled={!!reason}>
              {o.label}
              {reason && <span className="text-muted-foreground">({reason})</span>}
            </SelectItem>
          );
        })}
        {r.kind === 'unknown' && (
          <SelectItem value={current}>
            {current} <span className="text-st-unmapped">(not in list)</span>
          </SelectItem>
        )}
      </SelectContent>
    </Select>
  );
}

/** The mark next to a value that is not in its dropdown list. */
export function NotInListMark({ className }) {
  return (
    <span title="Not in the dropdown list; fix it in Settings → Dropdown lists" className={cn('whitespace-nowrap text-[11px] font-medium text-st-unmapped', className)}>
      Not in list
    </span>
  );
}
