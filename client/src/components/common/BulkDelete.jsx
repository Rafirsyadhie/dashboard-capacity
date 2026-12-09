import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { api, errorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/format';

/**
 * The rows ticked in a table for a bulk delete (2026-12-09). The tick column shows only after
 * "Delete rows" is pressed (`active`, the project owner asked the same day). Ticks are kept while paging through the table;
 * emptied when `resetKey` changes (filters, tab, category), so a hidden row is never deleted by surprise.
 * `labelOf(row)` names a row in the confirmation.
 */
export function useRowSelection(resetKey, labelOf) {
  const [picked, setPicked] = useState(() => new Map());
  const [active, setActive] = useState(false);
  const [key, setKey] = useState(resetKey);
  if (key !== resetKey) {
    setKey(resetKey);
    setPicked(new Map());
  }
  const update = (fn) =>
    setPicked((cur) => {
      const next = new Map(cur);
      fn(next);
      return next;
    });
  return {
    active,
    start: () => setActive(true),
    stop: () => {
      setActive(false);
      setPicked(new Map());
    },
    count: picked.size,
    ids: [...picked.keys()],
    labels: [...picked.values()],
    has: (row) => picked.has(row.id),
    toggle: (row) => update((m) => (m.has(row.id) ? m.delete(row.id) : m.set(row.id, labelOf(row)))),
    setMany: (rows, on) => update((m) => rows.forEach((r) => (on ? m.set(r.id, labelOf(r)) : m.delete(r.id)))),
    clear: () => setPicked(new Map()),
  };
}

const plural = (n, [one, many]) => `${formatNumber(n)} ${n === 1 ? one : many}`;

/** The toolbar button that shows the tick column; hidden while it is shown (the bar has Cancel). */
export function BulkDeleteButton({ selection }) {
  if (selection.active) return null;
  return (
    <Button variant="outline" size="sm" className="text-sev-critical hover:text-sev-critical" onClick={selection.start}>
      <Trash2 />
      Delete rows
    </Button>
  );
}

/**
 * While the tick column is shown: "N selected · Cancel · Delete selected" above the table, and its confirmation. The server backs the
 * database up first, then deletes every ticked row as a single delete would (each keeps its audit entry).
 */
export function BulkDeleteBar({ selection, path, noun, detail }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const remove = useMutation({
    mutationFn: () => api.post(`${path}/bulk-delete`, { ids: selection.ids }),
    onSuccess: async (r) => {
      setOpen(false);
      selection.stop();
      await qc.invalidateQueries();
      toast.success(`${plural(r.deleted, noun)} deleted`, { description: r.backupFile ? `Backup saved: ${r.backupFile}` : undefined, duration: 15000 });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (!selection.active) return null;
  const shown = selection.labels.slice(0, 5);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b bg-accent/40 px-3 py-2 text-sm">
      <span className="font-medium">{selection.count ? `${plural(selection.count, noun)} selected` : `Tick the ${noun[1]} to delete`}</span>
      <Button variant="ghost" size="xs" onClick={selection.stop} disabled={remove.isPending}>
        Cancel
      </Button>
      <Button variant="destructive" size="sm" className="ml-auto" onClick={() => setOpen(true)} disabled={!selection.count || remove.isPending}>
        <Trash2 />
        Delete selected
      </Button>

      <AlertDialog open={open} onOpenChange={(o) => !remove.isPending && setOpen(o)}>
        <AlertDialogContent className="sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {plural(selection.count, noun)}?</AlertDialogTitle>
            <AlertDialogDescription>
              {detail} A database backup is made first, and the audit log keeps a copy of every value.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="divide-y rounded-md border text-sm">
            {shown.map((label, i) => (
              <li key={i} className="truncate px-3 py-1.5">
                {label}
              </li>
            ))}
            {selection.count > shown.length && <li className="px-3 py-1.5 text-muted-foreground">and {formatNumber(selection.count - shown.length)} more</li>}
          </ul>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate()}>
              {remove.isPending && <Loader2 className="animate-spin" />}
              {remove.isPending ? 'Backing up and deleting…' : 'Back up and delete'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
