import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { api, ApiError, errorMessage } from '@/lib/api';
import { columnLetter } from '@/lib/inventory';
import { findingLabel, PATCHING_FIELDS, PATCHING_FOLLOW_UP_KEYS, toDateTimeInput, type PatchingRow } from '@/lib/patching';
import type { FilterOptions } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Values seen in the patching sheet; offered as suggestions next to those already in the data. */
const SHEET_CHOICES: Partial<Record<keyof PatchingRow, string[]>> = {
  agingStatus: ['On Track', 'Overdue'],
  vulnStatus: ['OPEN'],
  priorityCisa: ['Priority 1 (High)'],
  tindakLanjut: ['Patch', 'Terminate', 'Assessment'],
  status: ['Done', 'Not Done'],
  dac: ['Done'],
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Editing an existing finding; omitted when adding. */
  row?: PatchingRow;
  /** Only the follow-up columns (PATCHING_FOLLOW_UP_KEYS) of `row`, saved through /follow-up. */
  followUp?: boolean;
  onSaved?: (id: number) => void;
}

const asText = (row: PatchingRow | undefined, key: keyof PatchingRow, type: string) => {
  const v = row?.[key];
  if (v === null || v === undefined) return '';
  return type === 'datetime' ? toDateTimeInput(String(v)) : String(v);
};

export function PatchingFormDialog({ open, onOpenChange, row, followUp = false, onSaved }: Props) {
  const qc = useQueryClient();
  const isFollowUp = followUp && !!row;
  // Sheet order and column letters are kept in both modes; follow-up shows a subset.
  const fields = PATCHING_FIELDS.map((f, i) => ({ ...f, letter: columnLetter(i) })).filter((f) => !isFollowUp || PATCHING_FOLLOW_UP_KEYS.includes(f.key));
  const initial = Object.fromEntries(fields.map((f) => [f.key, asText(row, f.key, f.type)]));
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const options = useQuery({ queryKey: ['patching-filter-options'], queryFn: () => api.get<FilterOptions>('/patching/filter-options'), staleTime: 60_000 });

  const save = useMutation({
    mutationFn: async () => {
      const changed: Record<string, string | null> = {};
      for (const f of fields) {
        const now = (values[f.key] ?? '').trim();
        if (now !== (initial[f.key] ?? '').trim()) changed[f.key] = now === '' ? null : now;
      }
      if (row) {
        if (Object.keys(changed).length === 0) return { id: row.id, noop: true };
        await api.patch(isFollowUp ? `/patching/${row.id}/follow-up` : `/patching/${row.id}`, { values: changed });
        return { id: row.id, noop: false };
      }
      return { ...(await api.post<{ id: number }>('/patching', { values: changed })), noop: false };
    },
    onSuccess: async ({ id, noop }) => {
      if (!noop) {
        await qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('patching') });
        toast.success(isFollowUp ? 'Follow-up updated' : row ? 'Finding updated' : 'Finding added');
      }
      onOpenChange(false);
      onSaved?.(id);
    },
    onError: (err) => {
      if (err instanceof ApiError && Array.isArray(err.details)) {
        setErrors(Object.fromEntries((err.details as { path: string; message: string }[]).map((d) => [d.path, d.message])));
      }
      toast.error(errorMessage(err));
    },
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    if (!isFollowUp && !values.ipAddress?.trim() && !values.pluginName?.trim()) {
      setErrors({ ipAddress: 'Provide at least an ip or a pluginName' });
      return;
    }
    save.mutate();
  }

  const set = (key: string, v: string) => setValues((s) => ({ ...s, [key]: v }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn('flex max-h-[90dvh] flex-col gap-0 p-0', isFollowUp ? 'sm:max-w-xl' : 'sm:max-w-3xl')}>
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>{isFollowUp ? 'Update follow-up' : row ? 'Edit finding' : 'Add finding'}</DialogTitle>
          <DialogDescription>
            {isFollowUp && row
              ? `${findingLabel(row)}${row.pluginName && row.ipAddress ? ` on ${row.ipAddress}` : ''}. Other columns are changed with Edit.`
              : 'Fields follow the patching sheet: same headers, same order (A–R). A finding needs an ip or a pluginName; ip + pluginName must be unique.'}
          </DialogDescription>
        </DialogHeader>
        <form id="patching-form" onSubmit={submit} className="flex-1 overflow-y-auto px-6 py-5 scrollbar-thin">
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            {fields.map((f) => {
              const id = `pat-${f.key}`;
              const wide = f.type === 'longtext' || f.key === 'pluginName';
              const suggestions = [...new Set([...(SHEET_CHOICES[f.key] ?? []), ...(options.data?.[f.key] ?? []).map((o) => o.value)])];
              const common = {
                id,
                value: values[f.key] ?? '',
                maxLength: f.maxLength,
                'aria-invalid': !!errors[f.key] || undefined,
              };
              return (
                <div key={f.key} className={cn('space-y-1', wide && 'sm:col-span-2')}>
                  <Label htmlFor={id} className="gap-1.5 text-[13px]">
                    <span className="num w-3.5 text-[11px] font-normal text-muted-foreground" aria-hidden>
                      {f.letter}
                    </span>
                    {f.header}
                  </Label>
                  {f.type === 'longtext' ? (
                    <Textarea {...common} rows={f.key === 'solution' || f.key === 'remark' ? 3 : 2} onChange={(e) => set(f.key, e.target.value)} />
                  ) : (
                    <Input
                      {...common}
                      type={f.type === 'date' ? 'date' : f.type === 'datetime' ? 'datetime-local' : f.type === 'int' ? 'number' : 'text'}
                      step={f.type === 'int' ? 1 : f.type === 'datetime' ? 1 : undefined}
                      inputMode={f.type === 'int' ? 'numeric' : undefined}
                      list={f.type === 'text' && suggestions.length ? `${id}-list` : undefined}
                      onChange={(e) => set(f.key, e.target.value)}
                      className={f.type === 'ip' ? 'font-mono' : undefined}
                    />
                  )}
                  {f.type === 'text' && suggestions.length > 0 && (
                    <datalist id={`${id}-list`}>
                      {suggestions.slice(0, 200).map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  )}
                  {f.key === 'firstSeen' && row?.firstSeenRaw && !row.firstSeen && <p className="text-xs text-muted-foreground">The sheet had "{row.firstSeenRaw}", which is not a date.</p>}
                  {f.key === 'timeline' && row?.timelineRaw && !row.timeline && <p className="text-xs text-muted-foreground">The sheet had "{row.timelineRaw}", which is not a date.</p>}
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
          <Button type="submit" form="patching-form" disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" />}
            {isFollowUp ? 'Save follow-up' : row ? 'Save changes' : 'Add finding'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
