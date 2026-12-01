import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { ComboInput } from '@/components/common/ComboInput';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { api, ApiError, errorMessage, toQuery, formErrorMessage } from '@/lib/api';
import { CATEGORY_PAGE, formatDate, sheetQuarterOf, type Category } from '@/lib/format';
import { hwModelKey, type HwModelRefView } from '@/lib/hardwareModels';
import { shortHostname } from '@/lib/inventory';
import type { FieldMeta, FilterOptions, SheetColumnDef } from '@/lib/types';
import { cn } from '@/lib/utils';

/*
 * The form follows the EOS sheet (GET /records/layout): the same columns, in the same order,
 * labelled with the sheet's headers (decided 2026-11-26). One IP Address input: the server keeps
 * it as the original IP and derives the normalised one from it. Hostname and Q EOES are
 * computed; the follow-up columns (with Q Penyelesaian, the quarter of Timeline) are changed
 * from the follow-up panel.
 */

type Meta = FieldMeta & { maxLength: number | null };

const EDITABLE_STORES = ['asset', 'application', 'record', 'os', 'db'];
/** Identifier columns: every one the category's sheet shows is required (decided 2026-11-30). */
const IDENTIFIERS = ['assetName', 'ipAddress', 'serialNumber'];

type Item =
  | { kind: 'edit'; key: string; header: string; meta: Meta }
  | { kind: 'computed'; key: string; header: string; hint: string }
  | { kind: 'followUp'; key: string; header: string; type: string };

/**
 * Combo boxes (2026-12-01): type any value or pick one. The list is the sheet's own values followed
 * by those already in the EOS data (all categories).
 */
const COMBO_CHOICES: Record<string, string[]> = {
  criticality: ['Critical', 'Moderate', 'Non Critical'],
  environment: ['Virtual', 'Physic'],
  serverLocation: [],
};

const COMPUTED_HINT: Record<string, string> = {
  hostname: 'Fullname up to its first dot.',
  qEoes: 'Quarter of EOS OS Date.',
};

/** "A", "A and B", "A, B and C". */
function listOf(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

interface Props {
  category: Category;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recordId?: number;
  initial?: Record<string, string | null>;
  /** Original IP as written in the workbook, shown when it differs from the IP in the form. */
  originalIp?: string | null;
  onSaved?: (id: number) => void;
}

export function RecordFormDialog({ category, open, onOpenChange, recordId, initial = {}, originalIp, onSaved }: Props) {
  const qc = useQueryClient();
  const fields = useQuery({
    queryKey: ['fields', category],
    queryFn: () => api.get<Meta[]>(`/records/fields${toQuery({ category })}`),
    staleTime: Infinity,
  });
  const layout = useQuery({
    queryKey: ['sheet-layout', category],
    queryFn: () => api.get<{ columns: SheetColumnDef[] }>(`/records/layout${toQuery({ category })}`),
  });
  const options = useQuery({
    queryKey: ['filter-options', 'ALL'],
    queryFn: () => api.get<FilterOptions>('/records/filter-options'),
    staleTime: 60_000,
    enabled: open,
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

  const items = useMemo<Item[]>(() => {
    if (!fields.data || !layout.data) return [];
    const meta = new Map(fields.data.map((f) => [f.key, f]));
    const out: Item[] = [];
    for (const c of layout.data.columns) {
      if (c.id.startsWith('snapshot:')) continue;
      // Q Penyelesaian follows Timeline, which is set in Update follow-up (decided 2026-12-01).
      if (c.field === 'qPenyelesaian') {
        if (recordId) out.push({ kind: 'followUp', key: c.field, header: c.header, type: 'text' });
        continue;
      }
      if (COMPUTED_HINT[c.field]) {
        out.push({ kind: 'computed', key: c.field, header: c.header, hint: COMPUTED_HINT[c.field] });
        continue;
      }
      const key = c.field === 'ipDisplay' ? 'ipAddress' : c.field;
      const m = meta.get(key);
      if (!m) continue;
      if (EDITABLE_STORES.includes(m.store)) out.push({ kind: 'edit', key, header: c.header, meta: m });
      else if (recordId) out.push({ kind: 'followUp', key, header: c.header, type: m.type });
    }
    return out;
  }, [fields.data, layout.data, recordId]);
  const editable = items.filter((i): i is Extract<Item, { kind: 'edit' }> => i.kind === 'edit');
  const required = editable.filter((i) => IDENTIFIERS.includes(i.key));
  const requiredKeys = new Set(required.map((i) => i.key));
  const loading = fields.isLoading || layout.isLoading;

  const save = useMutation({
    mutationFn: async () => {
      const changed: Record<string, string | null> = {};
      for (const { key } of editable) {
        if (key === 'eosDate' && modelRef) continue;
        const now = (values[key] ?? '').trim();
        const before = (initial[key] ?? '').trim();
        if (now !== before) changed[key] = now === '' ? null : now;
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
      toast.error(formErrorMessage(err));
    },
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    const missing = required.filter((i) => !values[i.key]?.trim());
    if (missing.length) {
      setErrors(Object.fromEntries(missing.map((i) => [i.key, `${i.header} is required`])));
      return;
    }
    save.mutate();
  }

  const set = (key: string, v: string) => setValues((s) => ({ ...s, [key]: v }));

  function computedValue(key: string): string {
    if (key === 'hostname') return shortHostname(values.assetName);
    if (key === 'qEoes') return sheetQuarterOf(values.eosDate);
    return '';
  }

  function control({ key, meta: f }: Extract<Item, { kind: 'edit' }>) {
    const v = values[key] ?? '';
    const common = { id: `f-${key}`, 'aria-invalid': !!errors[key] || undefined };
    if (f.type === 'longtext') return <Textarea {...common} value={v} onChange={(e) => set(key, e.target.value)} rows={3} />;
    if (key === 'eosDate' && modelRef) {
      return (
        <>
          <Input {...common} type="date" value={(modelRef.eosDate ?? '').slice(0, 10)} disabled />
          <p className="text-xs text-muted-foreground">
            Set by the hardware model reference ({modelRef.model}, {formatDate(modelRef.eosDate)}). Change it on the Hardware model EOS page.
          </p>
        </>
      );
    }
    if (f.type === 'date') return <Input {...common} type="date" value={v.slice(0, 10)} onChange={(e) => set(key, e.target.value)} />;
    if (key in COMBO_CHOICES) {
      const choices = [...new Set([...COMBO_CHOICES[key], ...(options.data?.[key] ?? []).map((o) => o.value)].filter((c) => c.trim()))];
      return <ComboInput id={common.id} value={v} onChange={(next) => set(key, next)} options={choices} maxLength={f.maxLength ?? undefined} invalid={!!errors[key]} />;
    }
    if (f.type === 'datetime') return <Input {...common} type="datetime-local" value={v.replace(' ', 'T').slice(0, 16)} onChange={(e) => set(key, e.target.value.replace('T', ' '))} />;
    return (
      <>
        <Input {...common} value={v} maxLength={f.maxLength ?? undefined} onChange={(e) => set(key, e.target.value)} className={key === 'ipAddress' || key === 'serialNumber' ? 'font-mono' : undefined} />
        {key === 'ipAddress' && originalIp && originalIp !== (initial.ipAddress ?? '') && (
          <p className="text-xs text-muted-foreground">
            The workbook had “<span className="font-mono">{originalIp}</span>”.
          </p>
        )}
      </>
    );
  }

  function followUpText(key: string, type: string): string {
    if (key === 'qPenyelesaian') return sheetQuarterOf(values.timeline);
    const v = values[key] ?? '';
    return type === 'date' ? (v ? formatDate(v) : '') : v;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>{recordId ? 'Edit record' : `New ${CATEGORY_PAGE[category]} record`}</DialogTitle>
          <DialogDescription>
            Fields follow the {CATEGORY_PAGE[category]} sheet: same headers, same order.{' '}
            {required.length > 0 && `${listOf(required.map((i) => i.header))} ${required.length === 1 ? 'is' : 'are'} required (marked *). `}
            {recordId
              ? 'Follow-up columns are changed from the follow-up panel.'
              : 'Follow-up columns (Tindak Lanjut, Timeline, Q Penyelesaian, Remark, Summary Status…) are filled in from the follow-up panel after the record is created.'}
          </DialogDescription>
        </DialogHeader>
        <form id="record-form" onSubmit={submit} className="flex-1 overflow-y-auto px-6 py-5 scrollbar-thin">
          {loading && <p className="text-sm text-muted-foreground">Loading fields…</p>}
          {(fields.error || layout.error) && <p className="text-sm text-sev-critical">{errorMessage(fields.error ?? layout.error)}</p>}
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            {items.map((item) => {
              const id = `f-${item.key}`;
              const wide = (item.kind === 'edit' && item.meta.type === 'longtext') || (item.kind === 'followUp' && item.type === 'longtext');
              return (
                <div key={item.key} className={cn('space-y-1', wide && 'sm:col-span-2')}>
                  <Label htmlFor={id} className="text-[13px]" required={requiredKeys.has(item.key)}>
                    {item.header}
                  </Label>
                  {item.kind === 'edit' && control(item)}
                  {item.kind === 'computed' && (
                    <>
                      <Input id={id} value={computedValue(item.key)} readOnly disabled className={item.key === 'hostname' ? undefined : 'num'} />
                      <p className="text-xs text-muted-foreground">Computed: {item.hint}</p>
                    </>
                  )}
                  {item.kind === 'followUp' &&
                    (item.type === 'longtext' ? (
                      <Textarea id={id} value={followUpText(item.key, item.type)} readOnly disabled rows={2} />
                    ) : (
                      <Input id={id} value={followUpText(item.key, item.type)} readOnly disabled />
                    ))}
                  {errors[item.key] && <p className="text-xs text-sev-critical">{errors[item.key]}</p>}
                </div>
              );
            })}
          </div>
        </form>
        <DialogFooter className="border-t px-6 py-3">
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="record-form" disabled={save.isPending || loading}>
            {save.isPending && <Loader2 className="animate-spin" />}
            {recordId ? 'Save changes' : 'Create record'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
