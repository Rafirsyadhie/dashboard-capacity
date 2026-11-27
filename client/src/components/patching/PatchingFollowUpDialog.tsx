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
import { PATCHING_FOLLOW_UP_KEYS, type PatchingRow } from '@/lib/patching';
import type { FilterOptions } from '@/lib/types';

/** Values seen in the patching sheet, offered next to those already in the data. */
const SHEET_CHOICES: Record<string, string[]> = {
  tindakLanjut: ['Patch', 'Terminate', 'Assessment'],
  status: ['Done', 'Not Done'],
  vulnStatus: ['OPEN', 'CLOSED'],
  dac: ['Done'],
};

type Key = (typeof PATCHING_FOLLOW_UP_KEYS)[number];
type FormState = Record<Key, string> & { changeNote: string };

function initialState(row: PatchingRow): FormState {
  const s = Object.fromEntries(PATCHING_FOLLOW_UP_KEYS.map((k) => [k, row[k] === null || row[k] === undefined ? '' : String(row[k])])) as Record<Key, string>;
  return { ...s, changeNote: '' };
}

interface Props {
  row: PatchingRow;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}

/** "Update follow-up" for a patching finding, laid out like the EOS follow-up dialog (ActionDialog). */
export function PatchingFollowUpDialog({ row, open, onOpenChange, onSaved }: Props) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(() => initialState(row));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const initial = initialState(row);
  const options = useQuery({ queryKey: ['patching-filter-options'], queryFn: () => api.get<FilterOptions>('/patching/filter-options'), staleTime: 60_000 });
  const set = (k: keyof FormState, v: string) => setForm((s) => ({ ...s, [k]: v }));

  const save = useMutation({
    mutationFn: async () => {
      const values: Record<string, string | null> = {};
      for (const k of PATCHING_FOLLOW_UP_KEYS) {
        const now = form[k].trim();
        if (now === initial[k].trim()) continue;
        // An emptied Progress is left as it was.
        if (k === 'progressPercent' && now === '') continue;
        values[k] = now === '' ? null : now;
      }
      const changeNote = form.changeNote.trim();
      if (Object.keys(values).length === 0 && !changeNote) return false;
      await api.patch(`/patching/${row.id}/follow-up`, { values, ...(changeNote ? { changeNote } : {}) });
      return true;
    },
    onSuccess: async (changed) => {
      if (changed) {
        await qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('patching') });
        toast.success('Follow-up updated');
      }
      onOpenChange(false);
      onSaved?.();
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

  const err = (k: string) => errors[k] && <p className="text-xs text-sev-critical">{errors[k]}</p>;
  const suggest = (k: Key) => {
    const list = [...new Set([...(SHEET_CHOICES[k] ?? []), ...(options.data?.[k] ?? []).map((o) => o.value)])].slice(0, 200);
    return list.length ? (
      <datalist id={`pf-${k}-list`}>
        {list.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    ) : null;
  };
  const text = (k: Key, maxLength: number, placeholder?: string) => (
    <>
      <Input id={`pf-${k}`} value={form[k]} maxLength={maxLength} list={`pf-${k}-list`} placeholder={placeholder} aria-invalid={!!errors[k] || undefined} onChange={(e) => set(k, e.target.value)} />
      {suggest(k)}
      {err(k)}
    </>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>Update follow-up</DialogTitle>
          <DialogDescription>This is the follow-up from the patching sheet (Tindak Lanjut, Timeline, Status, vuln_status, DAC, Remark, Note) and its progress. Every change is recorded in the history.</DialogDescription>
        </DialogHeader>
        <form id="patching-follow-up-form" onSubmit={submit} className="flex-1 space-y-4 overflow-y-auto px-6 py-5 scrollbar-thin">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="pf-tindakLanjut">Tindak Lanjut</Label>
              {text('tindakLanjut', 100, 'e.g. Patch')}
            </div>
            <div className="space-y-1">
              <Label htmlFor="pf-timeline">Timeline</Label>
              <Input id="pf-timeline" type="date" value={form.timeline} aria-invalid={!!errors.timeline || undefined} onChange={(e) => set('timeline', e.target.value)} />
              {row.timelineRaw && !row.timeline && <p className="text-xs text-muted-foreground">The sheet had "{row.timelineRaw}", which is not a date.</p>}
              {err('timeline')}
            </div>
            <div className="space-y-1">
              <Label htmlFor="pf-status">Status</Label>
              {text('status', 100, 'e.g. Not Done')}
            </div>
            <div className="space-y-1">
              <Label htmlFor="pf-progressPercent">Progress (%)</Label>
              <Input
                id="pf-progressPercent"
                type="number"
                min={0}
                max={100}
                step={1}
                value={form.progressPercent}
                aria-invalid={!!errors.progressPercent || undefined}
                onChange={(e) => set('progressPercent', e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Set to 100% automatically when Status becomes Done.</p>
              {err('progressPercent')}
            </div>
            <div className="space-y-1">
              <Label htmlFor="pf-vulnStatus">vuln_status</Label>
              {text('vulnStatus', 50, 'e.g. CLOSED')}
              <p className="text-xs text-muted-foreground">Kept as written. Only Status decides Completed: Status Done counts the finding as Resolved for the SLA.</p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="pf-dac">DAC</Label>
              {text('dac', 100)}
            </div>
            <div className="space-y-1">
              <Label htmlFor="pf-pic">Responsible PIC (pic)</Label>
              {text('pic', 150)}
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="pf-remark">Remark</Label>
            <Textarea id="pf-remark" rows={3} maxLength={10_000} value={form.remark} onChange={(e) => set('remark', e.target.value)} />
            {err('remark')}
          </div>
          <div className="space-y-1">
            <Label htmlFor="pf-note">Note</Label>
            <Textarea id="pf-note" rows={2} maxLength={10_000} value={form.note} onChange={(e) => set('note', e.target.value)} />
            {err('note')}
          </div>
          <div className="space-y-1">
            <Label htmlFor="pf-change-note">Change note (optional)</Label>
            <Textarea id="pf-change-note" rows={2} maxLength={2000} value={form.changeNote} onChange={(e) => set('changeNote', e.target.value)} placeholder="Why is this changing? Saved with the history entry." />
            {err('changeNote')}
          </div>
        </form>
        <DialogFooter className="border-t px-6 py-3">
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="patching-follow-up-form" disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" />}
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
