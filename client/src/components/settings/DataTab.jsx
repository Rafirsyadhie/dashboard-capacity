import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ErrorState, Panel } from '@/components/common/states';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { PasswordInput } from '@/components/common/PasswordInput';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { api, errorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const EOS_SCOPES = ['os', 'db', 'hw'];
/** Inventory by page (2026-12-09): Operating System lists every row, so it empties the whole inventory. */
const INVENTORY_SCOPES = ['inventory_os', 'inventory_db', 'inventory_hw'];
const SCOPES = [...EOS_SCOPES, ...INVENTORY_SCOPES, 'patching'];
const SCOPE_LABEL = {
  os: 'EOS Operating System',
  db: 'EOS DB',
  hw: 'EOS Hardware',
  inventory_os: 'Inventory Operating System',
  inventory_db: 'Inventory DB',
  inventory_hw: 'Inventory Hardware',
  patching: 'Patching',
};
const SHORT_LABEL = { os: 'Operating System', db: 'DB', hw: 'Hardware', inventory_os: 'Operating System', inventory_db: 'DB', inventory_hw: 'Hardware' };
const n = (count, word, plural = `${word}s`) => `${formatNumber(count)} ${count === 1 ? word : plural}`;

/** Main count per scope; "empty" also covers the history and preloaded entries a scope removes. */
function describe(scope, d) {
  const c = d[scope];
  if (EOS_SCOPES.includes(scope)) return { headline: n(c.total, 'record'), empty: c.total + c.imports + c.reports + (c.demoHardwareModels ?? 0) === 0 };
  // Inventory Operating System and Patching also remove their import history (2026-12-10).
  if (INVENTORY_SCOPES.includes(scope)) return { headline: n(c.total, 'row'), empty: c.total + (c.imports ?? 0) === 0 };
  return { headline: n(c.total, 'finding'), empty: c.total + (c.imports ?? 0) + c.reports === 0 };
}

function ScopeRow({ row, label, checked, disabled, onChange, nested }) {
  const id = `clear-${row.scope}`;
  return (
    <li className={cn('flex items-center gap-3 py-3 pr-4', nested ? 'pl-11' : 'pl-4', row.empty && 'opacity-60')}>
      <Checkbox id={id} checked={checked} disabled={row.empty || disabled} onCheckedChange={(v) => onChange(v === true)} />
      <label htmlFor={id} className="min-w-0 flex-1 text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground"> · {row.empty ? 'no data' : row.headline}</span>
      </label>
    </li>
  );
}

/**
 * Settings → Empty data: permanently removes EOS categories, Inventory and/or Patching after a backup.
 * Admins only. Confirmed in two steps (2026-12-09): the admin's password, then a checklist that must
 * be ticked in full. The server checks the password again and makes the backup.
 */
export function DataTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['data-counts'], queryFn: () => api.get('/settings/data') });
  const [selected, setSelected] = useState([]);
  /** null (closed) → 'password' → 'checklist' */
  const [step, setStep] = useState(null);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [ticked, setTicked] = useState([]);
  const close = () => {
    setStep(null);
    setPassword('');
    setPasswordError('');
    setTicked([]);
  };
  const check = useMutation({
    mutationFn: () => api.post('/settings/data/check-password', { password }),
    onSuccess: () => {
      setPasswordError('');
      setStep('checklist');
    },
    onError: (e) => setPasswordError(errorMessage(e)),
  });
  const clear = useMutation({
    mutationFn: (scopes) => api.post('/settings/data/clear', { scopes, password }),
    onSuccess: async (r) => {
      close();
      setSelected([]);
      await qc.invalidateQueries();
      toast.success(`Data removed: ${r.scopes.map((s) => SCOPE_LABEL[s]).join(', ')}`, { description: r.backupFile ? `Backup saved: ${r.backupFile}` : undefined, duration: 15000 });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <p className="p-4 text-sm text-muted-foreground">Loading…</p>;
  const d = q.data;
  const rows = Object.fromEntries(SCOPES.map((s) => [s, { scope: s, ...describe(s, d) }]));
  const chosen = SCOPES.filter((s) => selected.includes(s) && !rows[s].empty).map((s) => rows[s]);
  const toggle = (scopes, on) => setSelected((cur) => (on ? [...new Set([...cur, ...scopes])] : cur.filter((x) => !scopes.includes(x))));

  const group = (scopes) => {
    const available = scopes.filter((s) => !rows[s].empty);
    const picked = available.filter((s) => selected.includes(s));
    return { available, checked: available.length > 0 && picked.length === available.length ? true : picked.length > 0 ? 'indeterminate' : false };
  };
  const groups = [
    { key: 'eos', label: 'EOS', scopes: EOS_SCOPES, headline: n(EOS_SCOPES.reduce((s, c) => s + d[c].total, 0), 'record'), ...group(EOS_SCOPES) },
    { key: 'inventory', label: 'Inventory', scopes: INVENTORY_SCOPES, headline: n(d.inventory.total, 'row'), ...group(INVENTORY_SCOPES) },
  ];
  const names = chosen.map((r) => SCOPE_LABEL[r.scope]).join(', ');
  const checklist = [
    ...chosen.map((r) => ({ key: r.scope, text: `${SCOPE_LABEL[r.scope]} · ${r.headline}${r.scope === 'inventory_os' ? ' (every inventory row)' : ''} will be removed.` })),
    { key: 'everyone', text: 'The data is removed for every user, not only for me.' },
  ];
  const allTicked = checklist.every((c) => ticked.includes(c.key));

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Permanently removes the selected data. A database backup is made first. Users, settings and the audit log are kept.</p>
      <Panel title="Empty data" description="Select the data to remove." bodyClassName="p-0">
        <ul className="divide-y">
          {groups.map((g) => (
            <li key={g.key}>
              <div className={cn('flex items-center gap-3 px-4 py-3', !g.available.length && 'opacity-60')}>
                <Checkbox id={`clear-${g.key}`} checked={g.checked} disabled={!g.available.length || clear.isPending} onCheckedChange={() => toggle(g.available, g.checked !== true)} />
                <label htmlFor={`clear-${g.key}`} className="min-w-0 flex-1 text-sm">
                  <span className="font-medium">{g.label}</span>
                  <span className="text-muted-foreground"> · {g.available.length ? g.headline : 'no data'}</span>
                </label>
              </div>
              <ul className="divide-y border-t">
                {g.scopes.map((s) => (
                  <ScopeRow key={s} row={rows[s]} label={SHORT_LABEL[s]} nested checked={selected.includes(s)} disabled={clear.isPending} onChange={(on) => toggle([s], on)} />
                ))}
              </ul>
            </li>
          ))}
          <ScopeRow row={rows.patching} label={SCOPE_LABEL.patching} checked={selected.includes('patching')} disabled={clear.isPending} onChange={(on) => toggle(['patching'], on)} />
        </ul>
        <div className="flex justify-end border-t px-4 py-3">
          <Button variant="destructive" disabled={!chosen.length || clear.isPending} onClick={() => setStep('password')}>
            <Trash2 />
            Empty selected data…
          </Button>
        </div>
      </Panel>

      {/* Step 1: the administrator's password */}
      <AlertDialog open={step === 'password'} onOpenChange={(o) => !o && !check.isPending && close()}>
        <AlertDialogContent className="sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Empty {names}?</AlertDialogTitle>
            <AlertDialogDescription>This data is removed for all users. A database backup is made first.</AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="divide-y rounded-md border text-sm">
            {chosen.map((r) => (
              <li key={r.scope} className="px-3 py-2">
                <span className="font-medium">{SCOPE_LABEL[r.scope]}</span>
                <span className="text-muted-foreground"> · {r.headline}</span>
              </li>
            ))}
          </ul>
          <form
            id="clear-password"
            className="space-y-1"
            onSubmit={(e) => {
              e.preventDefault();
              if (!password) return setPasswordError('Enter your password');
              check.mutate();
            }}
          >
            <Label htmlFor="clear-pw">Your password</Label>
            <PasswordInput
              id="clear-pw"
              autoFocus
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setPasswordError('');
              }}
              disabled={check.isPending}
              aria-invalid={!!passwordError || undefined}
              aria-describedby={passwordError ? 'clear-pw-error' : undefined}
            />
            {passwordError && (
              <p id="clear-pw-error" className="text-xs text-sev-critical">
                {passwordError}
              </p>
            )}
          </form>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={check.isPending}>Cancel</AlertDialogCancel>
            <Button type="submit" form="clear-password" variant="destructive" disabled={check.isPending}>
              {check.isPending && <Loader2 className="animate-spin" />}
              Delete
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Step 2: every item must be ticked before the data is emptied */}
      <AlertDialog open={step === 'checklist'} onOpenChange={(o) => !o && !clear.isPending && close()}>
        <AlertDialogContent className="sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>Tick every item to empty the data.</AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="space-y-2.5">
            {checklist.map((c) => (
              <li key={c.key} className="flex items-start gap-2.5 text-sm">
                <Checkbox
                  id={`clear-ok-${c.key}`}
                  className="mt-0.5"
                  checked={ticked.includes(c.key)}
                  disabled={clear.isPending}
                  onCheckedChange={(v) => setTicked((cur) => (v === true ? [...cur, c.key] : cur.filter((k) => k !== c.key)))}
                />
                <label htmlFor={`clear-ok-${c.key}`}>{c.text}</label>
              </li>
            ))}
          </ul>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={clear.isPending}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={!allTicked || clear.isPending} onClick={() => clear.mutate(chosen.map((r) => r.scope))}>
              {clear.isPending && <Loader2 className="animate-spin" />}
              {clear.isPending ? 'Backing up and emptying…' : 'Back up and empty'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
