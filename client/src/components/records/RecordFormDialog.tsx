import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { api, ApiError, errorMessage, toQuery } from '@/lib/api';
import { CATEGORY_PAGE, formatDate, type Category } from '@/lib/format';
import { hwModelKey, type HwModelRefView } from '@/lib/hardwareModels';
import type { FieldMeta } from '@/lib/types';

const EDITABLE_STORES = ['asset', 'application', 'record', 'os', 'db'];
const GROUP_TITLES: Record<string, string> = {
  identification: 'General information',
  specification: 'Infrastructure specifications',
  eos: 'EOS information',
  classification: 'EOS classification',
  os: 'Operating system columns',
  db: 'Database columns',
};
const GROUP_ORDER = ['identification', 'specification', 'eos', 'classification', 'os', 'db'];

interface Props {
  category: Category;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recordId?: number;
  initial?: Record<string, string | null>;
  onSaved?: (id: number) => void;
}

export function RecordFormDialog({ category, open, onOpenChange, recordId, initial = {}, onSaved }: Props) {
  const qc = useQueryClient();
  const fields = useQuery({
    queryKey: ['fields', category],
    queryFn: () => api.get<(FieldMeta & { maxLength: number | null })[]>(`/records/fields${toQuery({ category })}`),
    staleTime: Infinity,
  });
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, v ?? ''])));
  const [errors, setErrors] = useState<Record<string, string>>({});
  // EOS Hardware: a model in the hardware model reference sets the EOS date (decided 2026-11-26).
  const hwModels = useQuery({
    queryKey: ['hardware-models'],
    queryFn: () => api.get<{ items: (HwModelRefView & { modelKey: string })[] }>('/hardware-models'),
    enabled: category === 'HW' && open,
  });
  const modelRef = useMemo(() => {
    const key = category === 'HW' ? hwModelKey(values.hardwareModel) : null;
    return key ? (hwModels.data?.items.find((i) => i.modelKey === key) ?? null) : null;
  }, [category, values.hardwareModel, hwModels.data]);

  const editable = useMemo(() => (fields.data ?? []).filter((f) => EDITABLE_STORES.includes(f.store)), [fields.data]);
  const groups = GROUP_ORDER.map((g) => ({ g, items: editable.filter((f) => f.group === g) })).filter((x) => x.items.length);

  const save = useMutation({
    mutationFn: async () => {
      const changed: Record<string, string | null> = {};
      for (const f of editable) {
        if (f.key === 'eosDate' && modelRef) continue;
        const now = (values[f.key] ?? '').trim();
        const before = (initial[f.key] ?? '').trim();
        if (now !== before) changed[f.key] = now === '' ? null : now;
      }
      if (recordId) {
        if (Object.keys(changed).length === 0) return { id: recordId, noop: true };
        await api.patch(`/records/${recordId}`, { values: changed });
        return { id: recordId, noop: false };
      }
      return { ...(await api.post<{ id: number }>('/records', { category, values: changed })), noop: false };
    },
    onSuccess: async ({ id, noop }) => {
      if (!noop) {
        await qc.invalidateQueries();
        toast.success(recordId ? 'Record updated' : 'Record created');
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
    save.mutate();
  }

  const set = (key: string, v: string) => setValues((s) => ({ ...s, [key]: v }));

  function control(f: FieldMeta & { maxLength: number | null }) {
    const v = values[f.key] ?? '';
    const common = { id: `f-${f.key}`, 'aria-invalid': !!errors[f.key] || undefined };
    if (f.type === 'longtext') return <Textarea {...common} value={v} onChange={(e) => set(f.key, e.target.value)} rows={3} />;
    if (f.key === 'eosDate' && modelRef) {
      return (
        <>
          <Input {...common} type="date" value={(modelRef.eosDate ?? '').slice(0, 10)} disabled />
          <p className="text-xs text-muted-foreground">
            Set by the hardware model reference ({modelRef.model}, {formatDate(modelRef.eosDate)}). Change it on the Hardware model EOS page.
          </p>
        </>
      );
    }
    if (f.type === 'date') return <Input {...common} type="date" value={v.slice(0, 10)} onChange={(e) => set(f.key, e.target.value)} />;
    if (f.type === 'datetime') return <Input {...common} type="datetime-local" value={v.replace(' ', 'T').slice(0, 16)} onChange={(e) => set(f.key, e.target.value.replace('T', ' '))} />;
    return <Input {...common} value={v} maxLength={f.maxLength ?? undefined} onChange={(e) => set(f.key, e.target.value)} className={f.type === 'ip' || f.key === 'ipAddress' || f.key === 'serialNumber' ? 'font-mono' : undefined} />;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>{recordId ? 'Edit record' : `New ${CATEGORY_PAGE[category]} record`}</DialogTitle>
          <DialogDescription>
            Labels show the workbook column each field comes from. Follow-up fields (Tindak Lanjut, Timeline, status) are updated from the follow-up panel.
          </DialogDescription>
        </DialogHeader>
        <form id="record-form" onSubmit={submit} className="flex-1 space-y-6 overflow-y-auto px-6 py-5 scrollbar-thin">
          {fields.isLoading && <p className="text-sm text-muted-foreground">Loading fields…</p>}
          {groups.map(({ g, items }) => (
            <fieldset key={g}>
              <legend className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{GROUP_TITLES[g]}</legend>
              <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                {items.map((f) => (
                  <div key={f.key} className={f.type === 'longtext' ? 'space-y-1 sm:col-span-2' : 'space-y-1'}>
                    <Label htmlFor={`f-${f.key}`} className="flex items-baseline justify-between gap-2 text-[13px]">
                      <span>{f.label}</span>
                      {f.sourceHeader !== f.label && <span className="truncate text-[11px] font-normal text-muted-foreground" title={f.sourceHeader}>{f.sourceHeader}</span>}
                    </Label>
                    {control(f)}
                    {errors[f.key] && <p className="text-xs text-sev-critical">{errors[f.key]}</p>}
                  </div>
                ))}
              </div>
            </fieldset>
          ))}
        </form>
        <DialogFooter className="border-t px-6 py-3">
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="record-form" disabled={save.isPending || fields.isLoading}>
            {save.isPending && <Loader2 className="animate-spin" />}
            {recordId ? 'Save changes' : 'Create record'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
