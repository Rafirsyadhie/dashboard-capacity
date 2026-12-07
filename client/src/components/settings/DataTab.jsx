import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ErrorState, Panel } from '@/components/common/states';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { api, errorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const SCOPES = ['eos', 'inventory', 'patching'];
const SCOPE_LABEL = { eos: 'EOS', inventory: 'Inventory', patching: 'Patching' };
const n = (count, word, plural = `${word}s`) => `${formatNumber(count)} ${count === 1 ? word : plural}`;

/** Headline and the smaller lines under it, per module. */
function describe(scope, d) {
  if (scope === 'eos') {
    const c = d.eos;
    return {
      headline: `${n(c.total, 'record')} (OS ${formatNumber(c.byCategory.OS)} · DB ${formatNumber(c.byCategory.DB)} · HW ${formatNumber(c.byCategory.HW)})`,
      details: [
        `with ${n(c.actions, 'follow-up action')} and ${n(c.notes, 'note')}`,
        `${n(c.assets, 'asset')} · ${n(c.applications, 'application')} · ${n(c.imports, 'import')} in the import history · ${n(c.reports, 'report')} in the report history`,
        c.demoHardwareModels > 0 && `${n(c.demoHardwareModels, 'demo hardware model')} (models the team added are kept)`,
      ].filter(Boolean),
      empty: c.total + c.assets + c.applications + c.imports + c.reports + c.demoHardwareModels === 0,
    };
  }
  if (scope === 'inventory') {
    return { headline: n(d.inventory.total, 'row'), details: [], empty: d.inventory.total === 0 };
  }
  const c = d.patching;
  return {
    headline: n(c.total, 'finding'),
    details: [`with ${n(c.notes, 'note')} · ${n(c.reports, 'report')} in the report history`],
    empty: c.total + c.reports === 0,
  };
}

function originNote(c) {
  if (!c.total) return null;
  if (!c.real) return 'All demo data.';
  return c.demo ? `${formatNumber(c.real)} imported or entered by hand, ${formatNumber(c.demo)} demo.` : 'Imported or entered by hand: this is real data.';
}

/**
 * Settings → Data: empties EOS, Inventory and/or Patching after a backup, e.g. to load the real
 * workbook after a demo. Admins only; the server checks the typed DELETE and makes the backup.
 */
export function DataTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['data-counts'], queryFn: () => api.get('/settings/data') });
  const [selected, setSelected] = useState([]);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const clear = useMutation({
    mutationFn: (scopes) => api.post('/settings/data/clear', { scopes, confirm: typed }),
    onSuccess: async (r) => {
      setOpen(false);
      setSelected([]);
      setTyped('');
      await qc.invalidateQueries();
      toast.success(`${r.scopes.map((s) => SCOPE_LABEL[s]).join(', ')} emptied`, { description: r.backupFile ? `Backup saved: ${r.backupFile}` : undefined, duration: 15000 });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <p className="p-4 text-sm text-muted-foreground">Loading…</p>;
  const d = q.data;
  const rows = SCOPES.map((s) => ({ scope: s, ...describe(s, d) }));
  const chosen = rows.filter((r) => selected.includes(r.scope) && !r.empty);
  const all = SCOPES.every((s) => selected.includes(s));
  const toggle = (s, on) => setSelected((cur) => (on ? [...cur, s] : cur.filter((x) => x !== s)));

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Empty a module before loading real data, for example after a demo. A backup of the whole database is made first, so the data can be brought back with <span className="font-mono text-xs">npm run local:restore</span>. Users, roles, settings, value and column mappings, hardware models the team added and the audit log are always kept.
      </p>
      <Panel title="Empty data" description="Choose the modules to empty. Each module is removed completely; the others are not touched." bodyClassName="p-0">
        <ul className="divide-y">
          {rows.map((r) => {
            const note = originNote(d[r.scope]);
            const id = `clear-${r.scope}`;
            return (
              <li key={r.scope} className={cn('flex items-start gap-3 px-4 py-3', r.empty && 'opacity-60')}>
                <Checkbox id={id} className="mt-0.5" checked={selected.includes(r.scope)} disabled={r.empty || clear.isPending} onCheckedChange={(v) => toggle(r.scope, v === true)} />
                <label htmlFor={id} className="min-w-0 flex-1 text-sm">
                  <span className="font-medium">{SCOPE_LABEL[r.scope]}</span>
                  <span className="text-muted-foreground"> · {r.empty ? 'already empty' : r.headline}</span>
                  {!r.empty &&
                    r.details.map((line) => (
                      <span key={line} className="block text-xs text-muted-foreground">
                        {line}
                      </span>
                    ))}
                  {!r.empty && note && <span className="mt-0.5 block text-xs text-muted-foreground">{note}</span>}
                </label>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
          <p className="text-xs text-muted-foreground">{all ? 'The filtered-export history is emptied too, because those exports can come from any page.' : 'The filtered-export history is emptied only when all three modules are chosen.'}</p>
          <Button variant="destructive" disabled={!chosen.length || clear.isPending} onClick={() => setOpen(true)}>
            <Trash2 />
            Empty selected data…
          </Button>
        </div>
      </Panel>

      <AlertDialog
        open={open}
        onOpenChange={(o) => {
          if (clear.isPending) return;
          setOpen(o);
          if (!o) setTyped('');
        }}
      >
        <AlertDialogContent className="sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Empty {chosen.map((r) => SCOPE_LABEL[r.scope]).join(', ')}?</AlertDialogTitle>
            <AlertDialogDescription>This removes the following data for everyone. A backup is made first; if the backup fails, nothing is removed.</AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="divide-y rounded-md border text-sm">
            {chosen.map((r) => (
              <li key={r.scope} className="px-3 py-2">
                <span className="font-medium">{SCOPE_LABEL[r.scope]}</span>
                <span className="text-muted-foreground"> · {r.headline}</span>
                {r.details.map((line) => (
                  <span key={line} className="block text-xs text-muted-foreground">
                    {line}
                  </span>
                ))}
              </li>
            ))}
          </ul>
          <label className="block space-y-1 text-sm">
            <span>
              Type <span className="font-mono font-semibold">DELETE</span> to confirm
            </span>
            <Input autoFocus autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} disabled={clear.isPending} />
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={clear.isPending}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={typed !== 'DELETE' || clear.isPending} onClick={() => clear.mutate(chosen.map((r) => r.scope))}>
              {clear.isPending && <Loader2 className="animate-spin" />}
              {clear.isPending ? 'Backing up and emptying…' : 'Back up and empty'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
