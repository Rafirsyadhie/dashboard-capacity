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

const EOS_SCOPES = ['os', 'db', 'hw'];
const SCOPES = [...EOS_SCOPES, 'inventory', 'patching'];
const SCOPE_LABEL = { os: 'EOS Operating System', db: 'EOS DB', hw: 'EOS Hardware', inventory: 'Inventory', patching: 'Patching' };
const SHORT_LABEL = { os: 'Operating System', db: 'DB', hw: 'Hardware' };
const n = (count, word, plural = `${word}s`) => `${formatNumber(count)} ${count === 1 ? word : plural}`;

/** Headline and the smaller lines under it, per scope. */
function describe(scope, d) {
  const c = d[scope];
  if (EOS_SCOPES.includes(scope)) {
    return {
      headline: n(c.total, 'record'),
      details: [
        `with ${n(c.actions, 'follow-up action')} and ${n(c.notes, 'note')} · ${n(c.imports, 'import')} in the import history · ${n(c.reports, 'report')} in the report history`,
        scope === 'hw' && c.demoHardwareModels > 0 && `${n(c.demoHardwareModels, 'demo hardware model')} (models the team added are kept)`,
      ].filter(Boolean),
      empty: c.total + c.imports + c.reports + (c.demoHardwareModels ?? 0) === 0,
    };
  }
  if (scope === 'inventory') return { headline: n(c.total, 'row'), details: [], empty: c.total === 0 };
  return { headline: n(c.total, 'finding'), details: [`with ${n(c.notes, 'note')} · ${n(c.reports, 'report')} in the report history`], empty: c.total + c.reports === 0 };
}

function originNote(c) {
  if (!c.total) return null;
  if (!c.real) return 'All demo data.';
  return c.demo ? `${formatNumber(c.real)} imported or entered by hand, ${formatNumber(c.demo)} demo.` : 'Imported or entered by hand: this is real data.';
}

function ScopeRow({ row, label, checked, disabled, onChange, nested }) {
  const id = `clear-${row.scope}`;
  const note = originNote(row.counts);
  return (
    <li className={cn('flex items-start gap-3 py-3 pr-4', nested ? 'pl-11' : 'pl-4', row.empty && 'opacity-60')}>
      <Checkbox id={id} className="mt-0.5" checked={checked} disabled={row.empty || disabled} onCheckedChange={(v) => onChange(v === true)} />
      <label htmlFor={id} className="min-w-0 flex-1 text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground"> · {row.empty ? 'already empty' : row.headline}</span>
        {!row.empty &&
          row.details.map((line) => (
            <span key={line} className="block text-xs text-muted-foreground">
              {line}
            </span>
          ))}
        {!row.empty && note && <span className="mt-0.5 block text-xs text-muted-foreground">{note}</span>}
      </label>
    </li>
  );
}

/**
 * Settings → Empty data: empties EOS categories, Inventory and/or Patching after a backup, e.g. to
 * load the real workbook after a demo. Admins only; the server checks the typed DELETE and makes the backup.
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
  const rows = Object.fromEntries(SCOPES.map((s) => [s, { scope: s, counts: d[s], ...describe(s, d) }]));
  const chosen = SCOPES.filter((s) => selected.includes(s) && !rows[s].empty).map((s) => rows[s]);
  const all = SCOPES.every((s) => selected.includes(s) || rows[s].empty);
  const toggle = (scopes, on) => setSelected((cur) => (on ? [...new Set([...cur, ...scopes])] : cur.filter((x) => !scopes.includes(x))));

  const eosAvailable = EOS_SCOPES.filter((s) => !rows[s].empty);
  const eosChosen = eosAvailable.filter((s) => selected.includes(s));
  const eosChecked = eosAvailable.length > 0 && eosChosen.length === eosAvailable.length ? true : eosChosen.length > 0 ? 'indeterminate' : false;
  const eosTotal = EOS_SCOPES.reduce((s, c) => s + d[c].total, 0);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Empty data before loading real data, for example after a demo. A backup of the whole database is made first, so the data can be brought back with <span className="font-mono text-xs">npm run local:restore</span>. Users, roles, settings, value and column mappings, hardware models the team added and the audit log are always kept.
      </p>
      <Panel title="Empty data" description="Choose what to empty. Each choice is removed completely; everything else is not touched." bodyClassName="p-0">
        <ul className="divide-y">
          <li>
            <div className={cn('flex items-start gap-3 px-4 py-3', !eosAvailable.length && 'opacity-60')}>
              <Checkbox id="clear-eos" className="mt-0.5" checked={eosChecked} disabled={!eosAvailable.length || clear.isPending} onCheckedChange={() => toggle(eosAvailable, eosChecked !== true)} />
              <label htmlFor="clear-eos" className="min-w-0 flex-1 text-sm">
                <span className="font-medium">EOS</span>
                <span className="text-muted-foreground"> · {eosAvailable.length ? `${n(eosTotal, 'record')} in all categories` : 'already empty'}</span>
                <span className="block text-xs text-muted-foreground">Choose all categories here, or one by one below. Assets and applications are removed once no record uses them any more.</span>
              </label>
            </div>
            <ul className="divide-y border-t">
              {EOS_SCOPES.map((s) => (
                <ScopeRow key={s} row={rows[s]} label={SHORT_LABEL[s]} nested checked={selected.includes(s)} disabled={clear.isPending} onChange={(on) => toggle([s], on)} />
              ))}
            </ul>
          </li>
          {['inventory', 'patching'].map((s) => (
            <ScopeRow key={s} row={rows[s]} label={SCOPE_LABEL[s]} checked={selected.includes(s)} disabled={clear.isPending} onChange={(on) => toggle([s], on)} />
          ))}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
          <p className="text-xs text-muted-foreground">{all && chosen.length ? 'The filtered-export history is emptied too, because those exports can come from any page.' : 'The filtered-export history is emptied only when everything is chosen.'}</p>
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
