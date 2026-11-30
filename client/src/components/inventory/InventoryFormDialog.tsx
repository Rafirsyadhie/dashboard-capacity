import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, ApiError, toQuery, formErrorMessage } from '@/lib/api';
import { columnLetter, INVENTORY_FIELDS, INVENTORY_SHEET, shortHostname, type InventoryRow } from '@/lib/inventory';
import type { FilterOptions } from '@/lib/types';

/** Values shown in the inventory sheet; offered as suggestions next to those already in the data. */
const SHEET_CHOICES: Partial<Record<keyof InventoryRow, string[]>> = {
  systemEnvironment: ['Production', 'To be Production', 'Non Production'],
  serverFunction: ['Database', 'Application', 'Web'],
  criticality: ['Critical', 'Moderate', 'Non Critical'],
  isVirtual: ['Virtual', 'Physic'],
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Editing an existing row; omitted when adding. */
  row?: InventoryRow;
  /**
   * When adding: values filled in when the form opens, so the new server shows in the view it was
   * added from (DB: Function = Database, Hardware: Is Virtual = Physic; decided 2026-11-26).
   */
  defaults?: Partial<Record<keyof InventoryRow, string>>;
  /** Name of the view the form was opened from, for the note under a pre-filled field. */
  fromView?: string;
  onSaved?: (id: number) => void;
}

/** Both identify the server, so both are required (decided 2026-11-30). */
const REQUIRED = new Set<string>(['hostname', 'ipAddress']);

const asText = (v: unknown) => (v === null || v === undefined ? '' : String(v));

export function InventoryFormDialog({ open, onOpenChange, row, defaults, fromView, onSaved }: Props) {
  const qc = useQueryClient();
  const initial = Object.fromEntries(INVENTORY_FIELDS.map((f) => [f.key, asText(row?.[f.key])]));
  // Pre-filled values are not in `initial`, so they count as typed and are saved.
  const prefilled = row ? {} : (defaults ?? {});
  const [values, setValues] = useState<Record<string, string>>(() => ({ ...initial, ...prefilled }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const options = useQuery({
    queryKey: ['inventory-filter-options', 'all'],
    queryFn: () => api.get<FilterOptions>(`/inventory/filter-options${toQuery({ view: 'all' })}`),
    staleTime: 60_000,
  });

  const save = useMutation({
    mutationFn: async () => {
      const changed: Record<string, string | null> = {};
      for (const f of INVENTORY_FIELDS) {
        const now = (values[f.key] ?? '').trim();
        if (now !== (initial[f.key] ?? '').trim()) changed[f.key] = now === '' ? null : now;
      }
      if (row) {
        if (Object.keys(changed).length === 0) return { id: row.id, noop: true };
        await api.patch(`/inventory/${row.id}`, { values: changed });
        return { id: row.id, noop: false };
      }
      return { ...(await api.post<{ id: number }>('/inventory', { values: changed })), noop: false };
    },
    onSuccess: async ({ id, noop }) => {
      if (!noop) {
        await qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('inventory') });
        toast.success(row ? 'Server updated' : 'Added to the inventory');
      }
      onOpenChange(false);
      onSaved?.(id);
    },
    onError: (err) => {
      if (err instanceof ApiError && Array.isArray(err.details)) {
        setErrors(Object.fromEntries((err.details as { path: string; message: string }[]).map((d) => [d.path, d.message])));
      }
      toast.error(formErrorMessage(err));
    },
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    const missing = INVENTORY_FIELDS.filter((f) => REQUIRED.has(f.key) && !values[f.key]?.trim());
    if (missing.length) {
      setErrors(Object.fromEntries(missing.map((f) => [f.key, `${f.header} is required`])));
      return;
    }
    save.mutate();
  }

  const set = (key: string, v: string) => setValues((s) => ({ ...s, [key]: v }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>{row ? 'Edit server' : 'Add to inventory'}</DialogTitle>
          <DialogDescription>Fields follow the inventory sheet: same headers, same order. Hostname (column B) is filled from Fullname. Fullname and IP Address are required (marked *).</DialogDescription>
        </DialogHeader>
        <form id="inventory-form" onSubmit={submit} className="flex-1 overflow-y-auto px-6 py-5 scrollbar-thin">
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            {INVENTORY_SHEET.map((f, i) => {
              const id = `inv-${f.key}`;
              if (f.derived) {
                // Hostname (column B): computed from Fullname, never stored, as in the EOS form.
                return (
                  <div key={f.key} className="space-y-1">
                    <Label htmlFor={id} className="gap-1.5 text-[13px]">
                      <span className="num w-3.5 text-[11px] font-normal text-muted-foreground" aria-hidden>
                        {columnLetter(i)}
                      </span>
                      {f.header}
                    </Label>
                    <Input id={id} value={shortHostname(values.hostname)} readOnly disabled />
                    <p className="text-xs text-muted-foreground">Computed: Fullname up to its first dot.</p>
                  </div>
                );
              }
              const suggestions = [...new Set([...(SHEET_CHOICES[f.key] ?? []), ...(options.data?.[f.key] ?? []).map((o) => o.value)])];
              return (
                <div key={f.key} className="space-y-1">
                  <Label htmlFor={id} className="gap-1.5 text-[13px]" required={REQUIRED.has(f.key)}>
                    <span className="num w-3.5 text-[11px] font-normal text-muted-foreground" aria-hidden>
                      {columnLetter(i)}
                    </span>
                    {f.header}
                  </Label>
                  <Input
                    id={id}
                    type={f.type === 'date' ? 'date' : f.type === 'int' || f.type === 'number' ? 'number' : 'text'}
                    step={f.type === 'int' ? 1 : f.type === 'number' ? 'any' : undefined}
                    min={f.type === 'int' || f.type === 'number' ? 0 : undefined}
                    inputMode={f.type === 'int' ? 'numeric' : f.type === 'number' ? 'decimal' : undefined}
                    value={values[f.key] ?? ''}
                    maxLength={f.maxLength}
                    list={f.type === 'text' && suggestions.length ? `${id}-list` : undefined}
                    aria-invalid={!!errors[f.key] || undefined}
                    onChange={(e) => set(f.key, e.target.value)}
                    className={f.type === 'ip' ? 'font-mono' : undefined}
                  />
                  {f.type === 'text' && suggestions.length > 0 && (
                    <datalist id={`${id}-list`}>
                      {suggestions.slice(0, 200).map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  )}
                  {f.key === 'eosOsDate' && row?.eosOsDateRaw && !row.eosOsDate && (
                    <p className="text-xs text-muted-foreground">The sheet had "{row.eosOsDateRaw}", which is not a date.</p>
                  )}
                  {f.key in prefilled && values[f.key] === prefilled[f.key as keyof InventoryRow] && (
                    <p className="text-xs text-muted-foreground">Filled in so the server shows in {fromView ? `the ${fromView} view` : 'this view'}; change it if needed.</p>
                  )}
                  {errors[f.key] && <p className="text-xs text-sev-critical">{errors[f.key]}</p>}
                </div>
              );
            })}
          </div>
        </form>
        <DialogFooter className="border-t px-6 py-3">
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="inventory-form" disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" />}
            {row ? 'Save changes' : 'Add to inventory'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
