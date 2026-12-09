import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { api, ApiError, formErrorMessage } from '@/lib/api';
import { countDaysFrom, PATCHING_FIELDS, toDateTimeInput } from '@/lib/patching';
import { cn } from '@/lib/utils';

// Plain inputs only, no suggestion lists (2026-12-01, the project owner's request).

/** Both identify the finding, so both are required (decided 2026-11-30). */
const REQUIRED = new Set(['ipAddress', 'pluginName']);

const asText = (row, key, type) => {
  const v = row?.[key];
  if (v === null || v === undefined) return '';
  return type === 'datetime' ? toDateTimeInput(String(v)) : String(v);
};

export function PatchingFormDialog({ open, onOpenChange, row, onSaved }) {
  const qc = useQueryClient();
  const initial = Object.fromEntries(PATCHING_FIELDS.map((f) => [f.key, asText(row, f.key, f.type)]));
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});

  const save = useMutation({
    mutationFn: async () => {
      const changed = {};
      for (const f of PATCHING_FIELDS) {
        if (f.computed) continue;
        const now = (values[f.key] ?? '').trim();
        if (now !== (initial[f.key] ?? '').trim()) changed[f.key] = now === '' ? null : now;
      }
      if (row) {
        if (Object.keys(changed).length === 0) return { id: row.id, noop: true };
        await api.patch(`/patching/${row.id}`, { values: changed });
        return { id: row.id, noop: false };
      }
      return { ...(await api.post('/patching', { values: changed })), noop: false };
    },
    onSuccess: async ({ id, noop }) => {
      if (!noop) {
        await qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('patching') });
        toast.success(row ? 'Finding updated' : 'Finding added');
      }
      onOpenChange(false);
      onSaved?.(id);
    },
    onError: (err) => {
      if (err instanceof ApiError && Array.isArray(err.details)) {
        setErrors(Object.fromEntries(err.details.map((d) => [d.path, d.message])));
      }
      toast.error(formErrorMessage(err));
    },
  });

  function submit(e) {
    e.preventDefault();
    setErrors({});
    const missing = PATCHING_FIELDS.filter((f) => REQUIRED.has(f.key) && !values[f.key]?.trim());
    if (missing.length) {
      setErrors(Object.fromEntries(missing.map((f) => [f.key, `${f.formLabel ?? f.header} is required`])));
      return;
    }
    save.mutate();
  }

  const set = (key, v) => setValues((s) => ({ ...s, [key]: v }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>{row ? 'Edit finding' : 'Add finding'}</DialogTitle>
          <DialogDescription>Fields marked * are required. IP Address + Plugin Name must be unique.</DialogDescription>
        </DialogHeader>
        <form id="patching-form" onSubmit={submit} className="flex-1 overflow-y-auto px-6 py-5 scrollbar-thin">
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            {PATCHING_FIELDS.map((f) => {
              const id = `pat-${f.key}`;
              const wide = f.type === 'longtext' || f.key === 'pluginName';
              const common = {
                id,
                value: values[f.key] ?? '',
                maxLength: f.maxLength,
                'aria-invalid': !!errors[f.key] || undefined,
              };
              return (
                <div key={f.key} className={cn('space-y-1', wide && 'sm:col-span-2')}>
                  <Label htmlFor={id} className="gap-1.5 text-[13px]" required={REQUIRED.has(f.key)}>
                    {f.formLabel ?? f.header}
                  </Label>
                  {f.computed ? (
                    <>
                      <Input id={id} value={countDaysFrom(values.timeline) ?? ''} readOnly disabled className="num" />
                      <p className="text-xs text-muted-foreground">Computed: days between the target completion date and today.</p>
                    </>
                  ) : f.type === 'longtext' ? (
                    <Textarea {...common} rows={f.key === 'solution' || f.key === 'remark' ? 3 : 2} onChange={(e) => set(f.key, e.target.value)} />
                  ) : (
                    <Input
                      {...common}
                      // Date-and-time fields take a date only (Rafi 2026-12-02); an untouched value keeps its time.
                      {...(f.type === 'datetime' && { value: (values[f.key] ?? '').slice(0, 10) })}
                      type={f.type === 'date' || f.type === 'datetime' ? 'date' : f.type === 'int' ? 'number' : 'text'}
                      step={f.type === 'int' ? 1 : undefined}
                      inputMode={f.type === 'int' ? 'numeric' : undefined}
                      onChange={(e) => set(f.key, e.target.value)}
                      className={f.type === 'ip' ? 'font-mono' : undefined}
                    />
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
            {row ? 'Save changes' : 'Add finding'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
