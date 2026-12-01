import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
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
import { MITIGATION_LABEL, sheetQuarterOf, STATUS_LABEL, type Mitigation } from '@/lib/format';
import { mapMitigationText, mapStatusText, type ValueMappingRow } from '@/lib/mappings';
import type { ActionItem } from '@/lib/types';

/*
 * Tindak Lanjut and Status are plain text inputs, as in the sheet (2026-12-01, the project owner's
 * request). The server maps the text with the value mappings in Settings; the dialog shows what the
 * text counts as before saving.
 */
const MITIGATION_TEXT: Record<Mitigation, string> = { UPGRADE: 'Upgrade', MANAGE: 'Manage', TERMINATE: 'Terminate', UNDECIDED: '' };

/** The text to start from: the stored text when it still gives the current value, otherwise that value's name. */
function initialTindakLanjut(a: ActionItem | undefined, rows: ValueMappingRow[]): string {
  if (!a) return '';
  if (a.tindakLanjutRaw && mapMitigationText(rows, a.tindakLanjutRaw) === a.mitigationType) return a.tindakLanjutRaw;
  return MITIGATION_TEXT[a.mitigationType] || (a.tindakLanjutRaw ?? '');
}
function initialStatus(a: ActionItem | undefined, rows: ValueMappingRow[]): string {
  if (!a) return '';
  if (a.sourceStatus && (a.status === 'UNMAPPED' || mapStatusText(rows, a.sourceStatus) === a.status)) return a.sourceStatus;
  return a.status === 'UNMAPPED' || (a.status === 'NOT_STARTED' && !a.sourceStatus) ? '' : STATUS_LABEL[a.status];
}
interface Props {
  recordId: number;
  action?: ActionItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type FormState = {
  title: string;
  targetDate: string;
  responsiblePic: string;
  responsibleTeam: string;
  escalationTrigger: string;
  waktuPelaporanTindakLanjut: string;
  remark: string;
  note: string;
};

function initialState(a?: ActionItem): FormState {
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

export function ActionDialog({ recordId, action, open, onOpenChange }: Props) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(() => initialState(action));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const initial = initialState(action);
  const isPrimary = action?.isPrimary ?? false;
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((s) => ({ ...s, [k]: v }));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const mappings = useQuery({ queryKey: ['value-mappings'], queryFn: () => api.get<{ mappings: ValueMappingRow[] }>('/settings/value-mappings'), enabled: open, staleTime: 60_000 });
  const rows = useMemo(() => mappings.data?.mappings ?? [], [mappings.data]);
  // null = not typed in yet: the input shows the starting text, which needs the mappings.
  const [tindakLanjut, setTindakLanjut] = useState<string | null>(null);
  const [summaryStatus, setSummaryStatus] = useState<string | null>(null);
  const startTindakLanjut = initialTindakLanjut(action, rows);
  const startStatus = initialStatus(action, rows);
  const tlText = tindakLanjut ?? startTindakLanjut;
  const statusText = summaryStatus ?? startStatus;
  const tlCounts = mapMitigationText(rows, tlText);
  const statusCounts = mapStatusText(rows, statusText);
  const [deleteReason, setDeleteReason] = useState('');

  // Only additional actions can be deleted; the follow-up from the workbook stays (2026-11-30).
  const remove = useMutation({
    mutationFn: () => api.delete(`/actions/${action!.id}`, deleteReason.trim() ? { note: deleteReason.trim() } : {}),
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
      const payload: Record<string, unknown> = {};
      (Object.keys(form) as (keyof FormState)[]).forEach((k) => {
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
        setErrors(Object.fromEntries((err.details as { path: string; message: string }[]).map((d) => [d.path, d.message])));
      }
      toast.error(formErrorMessage(err));
    },
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    if (!isPrimary && !form.title.trim()) {
      setErrors({ title: 'Action title is required' });
      return;
    }
    save.mutate();
  }

  const err = (k: string) => errors[k] && <p className="text-xs text-sev-critical">{errors[k]}</p>;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>{action ? (isPrimary ? 'Update follow-up' : 'Update action') : 'Add action'}</DialogTitle>
          <DialogDescription>
            {isPrimary
              ? 'This is the follow-up from the workbook (Tindak Lanjut, Timeline, Q Penyelesaian, Remark, Summary Status). Every change is recorded in the history.'
              : 'An additional task that supports this record’s mitigation. Action title is required (marked *). Every change is recorded in the history.'}
          </DialogDescription>
        </DialogHeader>
        <form id="action-form" onSubmit={submit} className="flex-1 space-y-4 overflow-y-auto px-6 py-5 scrollbar-thin">
          {action?.status === 'UNMAPPED' && (
            <div className="rounded-md border border-st-unmapped/30 bg-st-unmapped-soft px-3 py-2 text-sm text-st-unmapped">
              Status “{action.sourceStatus}” is not mapped to a standard status. Type a status below that is (e.g. In Progress, Done), or add a mapping in Settings.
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
              <Input id="a-tl" value={tlText} maxLength={100} disabled={mappings.isLoading} onChange={(e) => setTindakLanjut(e.target.value)} placeholder="e.g. Upgrade" aria-invalid={!!errors.tindakLanjut || undefined} />
              <p className="text-xs text-muted-foreground">
                {!tlText.trim()
                  ? 'Blank counts as Undecided.'
                  : tlCounts === 'UNDECIDED'
                    ? 'Not recognised, so it counts as Undecided. Upgrade, Manage / Extend and Terminate are recognised; other wording needs a mapping in Settings.'
                    : `Counts as ${MITIGATION_LABEL[tlCounts]}.`}
              </p>
              {err('tindakLanjut')}
            </div>
            <div className="space-y-1">
              <Label htmlFor="a-target">Timeline</Label>
              <Input id="a-target" type="date" value={form.targetDate} onChange={(e) => set('targetDate', e.target.value)} />
              {err('targetDate')}
            </div>
            {isPrimary && (
              <div className="space-y-1">
                <Label htmlFor="a-qp">Q Penyelesaian</Label>
                <Input id="a-qp" value={sheetQuarterOf(form.targetDate)} readOnly disabled className="num" />
                <p className="text-xs text-muted-foreground">Computed: quarter of Timeline.</p>
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="a-status">Status</Label>
              <Input id="a-status" value={statusText} maxLength={100} disabled={mappings.isLoading} onChange={(e) => setSummaryStatus(e.target.value)} placeholder="e.g. In Progress" aria-invalid={!!errors.summaryStatus || undefined} />
              <p className={statusCounts === 'UNMAPPED' ? 'text-xs text-st-unmapped' : 'text-xs text-muted-foreground'}>
                {!statusText.trim()
                  ? 'Blank counts as Not started.'
                  : statusCounts === 'UNMAPPED'
                    ? 'Not mapped: shown as Unmapped status until a mapping is added in Settings. Mapped wording includes In Progress, Done, Pending, On Hold and Not Started.'
                    : `Counts as ${STATUS_LABEL[statusCounts]}.`}
              </p>
              {err('summaryStatus')}
              <p className="text-xs text-muted-foreground">Overdue is shown automatically when the Timeline passes; it is never set by hand.</p>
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
