import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { api, ApiError, errorMessage, formErrorMessage } from '@/lib/api';
import { ChoiceSelect } from '@/components/common/ChoiceSelect';
import { countsAsLabel, doneText, resolveChoice, useDropdowns } from '@/lib/dropdowns';
import { sheetQuarterOf } from '@/lib/format';

/*
 * Tindak Lanjut and Status are chosen from the dropdown lists in Settings (2026-12-09). The dialog
 * shows what the choice counts as; a stored value that is not in the list is kept unless changed.
 */
function initialState(a) {
  return {
    title: a?.title ?? '',
    targetDate: a?.targetDate ?? '',
    responsiblePic: a?.responsiblePic ?? '',
    responsibleTeam: a?.responsibleTeam ?? '',
    escalationTrigger: a?.escalationTrigger ?? '',
    waktuPelaporanTindakLanjut: a?.waktuPelaporanTindakLanjut ?? '',
    remark: a?.remark ?? '',
    note: '',
  };
}

export function ActionDialog({ recordId, action, open, onOpenChange }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(() => initialState(action));
  const [errors, setErrors] = useState({});
  const initial = initialState(action);
  const isPrimary = action?.isPrimary ?? false;
  const set = (k, v) => setForm((s) => ({ ...s, [k]: v }));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const lists = useDropdowns(open);
  const tlList = lists.data?.EOS_TINDAK_LANJUT;
  const statusList = lists.data?.EOS_STATUS;
  // null = not changed: the dropdown shows the stored value.
  const [tindakLanjut, setTindakLanjut] = useState(null);
  const [summaryStatus, setSummaryStatus] = useState(null);
  const startTindakLanjut = action?.tindakLanjutRaw ?? '';
  const startStatus = action?.sourceStatus ?? '';
  const tlText = tindakLanjut ?? startTindakLanjut;
  const statusText = summaryStatus ?? startStatus;
  const tl = resolveChoice(tlList, tlText);
  const st = resolveChoice(statusList, statusText);
  // Done is saved with the Tindak Lanjut ("Done Upgrade"), so it needs one first (2026-12-10).
  const isDone = st.kind === 'option' && st.option.countsAs === 'COMPLETED';
  const doneNeedsTl = (o) => (o.countsAs === 'COMPLETED' && tl.kind === 'blank' ? 'choose a Tindak Lanjut first' : null);
  const [deleteReason, setDeleteReason] = useState('');

  // Only additional actions can be deleted; the follow-up from the workbook stays (2026-11-30).
  const remove = useMutation({
    mutationFn: () => api.delete(`/actions/${action.id}`, deleteReason.trim() ? { note: deleteReason.trim() } : {}),
    onSuccess: async () => {
      setConfirmDelete(false);
      onOpenChange(false);
      toast.success('Action deleted');
      await qc.invalidateQueries();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = {};
      Object.keys(form).forEach((k) => {
        if (k === 'note') return;
        if (form[k] !== initial[k]) payload[k] = form[k] === '' ? null : form[k];
      });
      if (tindakLanjut !== null && tindakLanjut.trim() !== startTindakLanjut.trim()) payload.tindakLanjut = tindakLanjut.trim() || null;
      if (summaryStatus !== null && summaryStatus.trim() !== startStatus.trim()) payload.summaryStatus = summaryStatus.trim() || null;
      if (form.note.trim()) payload.note = form.note.trim();
      if (action) {
        if (Object.keys(payload).length === 0) return false;
        await api.patch(`/actions/${action.id}`, payload);
      } else {
        await api.post('/actions', { ...payload, eosRecordId: recordId, title: form.title });
      }
      return true;
    },
    onSuccess: async (changed) => {
      if (changed) {
        await qc.invalidateQueries();
        toast.success(action ? 'Follow-up updated' : 'Action added');
      }
      onOpenChange(false);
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
    if (!isPrimary && !form.title.trim()) {
      setErrors({ title: 'Action title is required' });
      return;
    }
    save.mutate();
  }

  const err = (k) => errors[k] && <p className="text-xs text-sev-critical">{errors[k]}</p>;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>{action ? (isPrimary ? 'Update follow-up' : 'Update action') : 'Add action'}</DialogTitle>
          <DialogDescription>
            {isPrimary
              ? 'Every change is saved in the history.'
              : 'An extra task for this record. Fields marked * are required.'}
          </DialogDescription>
        </DialogHeader>
        <form id="action-form" onSubmit={submit} className="flex-1 space-y-4 overflow-y-auto px-6 py-5 scrollbar-thin">
          {action?.status === 'UNMAPPED' && (
            <div className="rounded-md border border-st-unmapped/30 bg-st-unmapped-soft px-3 py-2 text-sm text-st-unmapped">
              Status “{action.sourceStatus}” is not in the list. Choose a Status below, or fix it in Settings → Dropdown lists.
            </div>
          )}
          {!isPrimary && (
            <div className="space-y-1">
              <Label htmlFor="a-title" required>
                Action title
              </Label>
              <Input id="a-title" value={form.title} onChange={(e) => set('title', e.target.value)} aria-invalid={!!errors.title || undefined} placeholder="e.g. Application compatibility test" />
              {err('title')}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="a-tl">Tindak Lanjut</Label>
              <ChoiceSelect id="a-tl" list={tlList} value={tlText} onChange={setTindakLanjut} invalid={!!errors.tindakLanjut} />
              <p className={tl.kind === 'unknown' ? 'text-xs text-st-unmapped' : 'text-xs text-muted-foreground'}>
                {tl.kind === 'blank' ? 'Blank counts as Undecided.' : tl.kind === 'unknown' ? 'Not in the list, so it counts as Undecided.' : `Counts as ${countsAsLabel('EOS_TINDAK_LANJUT', tl.option.countsAs)}.`}
              </p>
              {err('tindakLanjut')}
            </div>
            <div className="space-y-1">
              <Label htmlFor="a-target">Target completion date</Label>
              <Input id="a-target" type="date" value={form.targetDate} onChange={(e) => set('targetDate', e.target.value)} />
              {err('targetDate')}
            </div>
            {isPrimary && (
              <div className="space-y-1">
                <Label htmlFor="a-qp">Q Penyelesaian</Label>
                <Input id="a-qp" value={sheetQuarterOf(form.targetDate)} readOnly disabled className="num" />
                <p className="text-xs text-muted-foreground">Computed: quarter of the target completion date.</p>
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="a-status">Status</Label>
              <ChoiceSelect id="a-status" list={statusList} value={statusText} onChange={setSummaryStatus} invalid={!!errors.summaryStatus} unavailable={doneNeedsTl} />
              <p className={st.kind === 'unknown' ? 'text-xs text-st-unmapped' : 'text-xs text-muted-foreground'}>
                {st.kind === 'blank'
                  ? 'Blank counts as Not started.'
                  : st.kind === 'unknown'
                    ? 'Not in the list, so it shows as Unmapped status.'
                    : isDone
                      ? `Saved as “${doneText(statusList, tlList, statusText, tlText)}”.`
                      : `Counts as ${countsAsLabel('EOS_STATUS', st.option.countsAs)}.`}
              </p>
              {err('summaryStatus')}
              <p className="text-xs text-muted-foreground">Target date missed is shown automatically after the target completion date; it is never set by hand.</p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="a-pic">Responsible PIC</Label>
              <Input id="a-pic" value={form.responsiblePic} onChange={(e) => set('responsiblePic', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="a-team">Responsible team</Label>
              <Input id="a-team" value={form.responsibleTeam} onChange={(e) => set('responsibleTeam', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="a-esc">Escalation trigger</Label>
              <Input id="a-esc" value={form.escalationTrigger} onChange={(e) => set('escalationTrigger', e.target.value)} placeholder="e.g. Project Dependency" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="a-wp">Waktu Pelaporan Tindak Lanjut</Label>
              <Input id="a-wp" value={form.waktuPelaporanTindakLanjut} onChange={(e) => set('waktuPelaporanTindakLanjut', e.target.value)} placeholder="e.g. Laporan Awal tahun 2026" />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="a-remark">Remark</Label>
            <Textarea id="a-remark" rows={3} value={form.remark} onChange={(e) => set('remark', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="a-note">Change note</Label>
            <Textarea id="a-note" rows={2} value={form.note} onChange={(e) => set('note', e.target.value)} placeholder="Why is this changing? Saved with the history entry." />
          </div>
        </form>
        <DialogFooter className="border-t px-6 py-3">
          {action && !isPrimary && (
            <Button variant="outline" type="button" className="text-sev-critical hover:text-sev-critical sm:mr-auto" onClick={() => setConfirmDelete(true)} disabled={save.isPending}>
              <Trash2 />
              Delete action
            </Button>
          )}
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="action-form" disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" />}
            {action ? 'Save changes' : 'Add action'}
          </Button>
        </DialogFooter>
      </DialogContent>
      {action && !isPrimary && (
        <AlertDialog open={confirmDelete} onOpenChange={(o) => !remove.isPending && setConfirmDelete(o)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this action?</AlertDialogTitle>
              <AlertDialogDescription>
                <span className="font-medium text-foreground">{action.title}</span> is removed from the Action timeline. Its history stays in Monitoring history, marked as deleted, and the audit log keeps a copy of every value. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-1">
              <Label htmlFor="a-delete-reason">Reason (optional)</Label>
              <Textarea id="a-delete-reason" rows={2} value={deleteReason} onChange={(e) => setDeleteReason(e.target.value)} placeholder="e.g. Added by mistake" />
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
              <Button variant="destructive" onClick={() => remove.mutate()} disabled={remove.isPending}>
                {remove.isPending && <Loader2 className="animate-spin" />}
                Delete action
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </Dialog>
  );
}
