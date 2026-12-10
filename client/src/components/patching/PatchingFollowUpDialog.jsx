import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ChoiceSelect } from '@/components/common/ChoiceSelect';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { api, ApiError, formErrorMessage } from '@/lib/api';
import { countsAsLabel, doneText, resolveChoice, useDropdowns } from '@/lib/dropdowns';
import { PATCHING_FOLLOW_UP_KEYS } from '@/lib/patching';

function initialState(row) {
  const s = Object.fromEntries(PATCHING_FOLLOW_UP_KEYS.map((k) => [k, row[k] === null || row[k] === undefined ? '' : String(row[k])]));
  return { ...s, changeNote: '' };
}

/** "Update follow-up" for a patching finding, laid out like the EOS follow-up dialog (ActionDialog). */
export function PatchingFollowUpDialog({ row, open, onOpenChange, onSaved }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(() => initialState(row));
  const [errors, setErrors] = useState({});
  const initial = initialState(row);
  const set = (k, v) => setForm((s) => ({ ...s, [k]: v }));
  const lists = useDropdowns(open);
  const tlList = lists.data?.PATCHING_TINDAK_LANJUT;
  const statusList = lists.data?.PATCHING_STATUS;
  const tl = resolveChoice(tlList, form.tindakLanjut);
  const st = resolveChoice(statusList, form.status);
  // Done is saved with the Tindak Lanjut ("Done Patch"), so it needs one first (2026-12-10).
  const isDone = st.kind === 'option' && st.option.countsAs === 'COMPLETED';
  const doneNeedsTl = (o) => (o.countsAs === 'COMPLETED' && tl.kind === 'blank' ? 'choose a Tindak Lanjut first' : null);

  const save = useMutation({
    mutationFn: async () => {
      const values = {};
      for (const k of PATCHING_FOLLOW_UP_KEYS) {
        const now = form[k].trim();
        if (now === initial[k].trim()) continue;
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
        setErrors(Object.fromEntries(err.details.map((d) => [d.path, d.message])));
      }
      toast.error(formErrorMessage(err));
    },
  });

  function submit(e) {
    e.preventDefault();
    setErrors({});
    save.mutate();
  }

  const err = (k) => errors[k] && <p className="text-xs text-sev-critical">{errors[k]}</p>;
  // Plain inputs, no suggestion lists (2026-12-01); Tindak Lanjut and Status are dropdowns (2026-12-09).
  const text = (k, maxLength, placeholder) => (
    <>
      <Input id={`pf-${k}`} value={form[k]} maxLength={maxLength} placeholder={placeholder} aria-invalid={!!errors[k] || undefined} onChange={(e) => set(k, e.target.value)} />
      {err(k)}
    </>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>Update follow-up</DialogTitle>
          <DialogDescription>Every change is saved in the history.</DialogDescription>
        </DialogHeader>
        <form id="patching-follow-up-form" onSubmit={submit} className="flex-1 space-y-4 overflow-y-auto px-6 py-5 scrollbar-thin">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="pf-tindakLanjut">Tindak Lanjut</Label>
              <ChoiceSelect id="pf-tindakLanjut" list={tlList} value={form.tindakLanjut} onChange={(v) => set('tindakLanjut', v)} invalid={!!errors.tindakLanjut} />
              {tl.kind !== 'option' && <p className={tl.kind === 'unknown' ? 'text-xs text-st-unmapped' : 'text-xs text-muted-foreground'}>{tl.kind === 'unknown' ? 'Not in the list, so it counts as not decided.' : 'Blank counts as not decided.'}</p>}
              {err('tindakLanjut')}
            </div>
            <div className="space-y-1">
              <Label htmlFor="pf-timeline">Target completion date</Label>
              <Input id="pf-timeline" type="date" value={form.timeline} aria-invalid={!!errors.timeline || undefined} onChange={(e) => set('timeline', e.target.value)} />
              {row.timelineRaw && !row.timeline && <p className="text-xs text-muted-foreground">The sheet had "{row.timelineRaw}", which is not a date.</p>}
              {err('timeline')}
            </div>
            <div className="space-y-1">
              <Label htmlFor="pf-status">Status</Label>
              <ChoiceSelect id="pf-status" list={statusList} value={form.status} onChange={(v) => set('status', v)} invalid={!!errors.status} unavailable={doneNeedsTl} />
              <p className={st.kind === 'unknown' ? 'text-xs text-st-unmapped' : 'text-xs text-muted-foreground'}>
                {st.kind === 'blank'
                  ? 'Blank counts as Not started.'
                  : st.kind === 'unknown'
                    ? 'Not in the list, so it shows as Unmapped status.'
                    : isDone
                      ? `Saved as “${doneText(statusList, tlList, form.status, form.tindakLanjut)}”.`
                      : `Counts as ${countsAsLabel('PATCHING_STATUS', st.option.countsAs)}.`}
              </p>
              {err('status')}
            </div>
            <div className="space-y-1">
              <Label htmlFor="pf-vulnStatus">Vuln Status</Label>
              {text('vulnStatus', 50, 'e.g. CLOSED')}
              <p className="text-xs text-muted-foreground">Kept as written. Only Status decides Completed, also for the SLA.</p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="pf-pic">Responsible PIC</Label>
              {text('pic', 150)}
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="pf-remark">Remarks</Label>
            <Textarea id="pf-remark" rows={3} maxLength={10_000} value={form.remark} onChange={(e) => set('remark', e.target.value)} />
            {err('remark')}
          </div>
          <div className="space-y-1">
            <Label htmlFor="pf-responseSme">Response SME</Label>
            <Textarea id="pf-responseSme" rows={2} maxLength={10_000} value={form.responseSme} onChange={(e) => set('responseSme', e.target.value)} />
            {err('responseSme')}
          </div>
          <div className="space-y-1">
            <Label htmlFor="pf-validasiTimVa">Validasi Tim VA</Label>
            <Textarea id="pf-validasiTimVa" rows={2} maxLength={10_000} value={form.validasiTimVa} onChange={(e) => set('validasiTimVa', e.target.value)} />
            {err('validasiTimVa')}
          </div>
          <div className="space-y-1">
            <Label htmlFor="pf-change-note">Change note</Label>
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
