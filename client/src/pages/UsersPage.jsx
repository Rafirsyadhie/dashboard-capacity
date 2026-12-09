import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Loader2, LockOpen, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable } from '@/components/common/DataTable';
import { PageHeader, Panel } from '@/components/common/states';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { api, ApiError, errorMessage, formErrorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

/** The three read-only roles, chosen under one "Viewer" role in the form (2026-11-30). */
const VIEWER_ACCESS = [
  { code: 'VIEWER', label: 'Viewer EOS', hint: 'EOS dashboard, EOS OS, DB and Hardware, the inventory' },
  { code: 'VIEWER_PATCHING', label: 'Viewer Patching', hint: 'Patching dashboard and Patching findings' },
  { code: 'VIEWER_ALL', label: 'Viewer EOS & Patching', hint: 'Everything both viewers can see' },
];
const isViewerCode = (code) => VIEWER_ACCESS.some((v) => v.code === code);

function UserDialog({ data, user, onClose }) {
  const qc = useQueryClient();
  const { user: me } = useAuth();
  const isSelf = user?.id === me?.id;
  const [form, setForm] = useState({
    username: user?.username ?? '',
    fullName: user?.fullName ?? '',
    email: user?.email ?? '',
    roleCode: user?.role.code ?? 'VIEWER',
    teamName: user?.team?.name ?? '',
    isActive: user?.isActive ?? true,
    password: '',
  });
  const [errors, setErrors] = useState({});
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const save = useMutation({
    mutationFn: () => {
      const base = { fullName: form.fullName, email: form.email || null, roleId: role?.id, teamName: form.teamName.trim() || null };
      if (user) return api.patch(`/users/${user.id}`, { ...base, isActive: form.isActive, ...(form.password ? { password: form.password } : {}) });
      return api.post('/users', { ...base, username: form.username, password: form.password });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['users'] });
      toast.success(user ? 'User updated' : 'User created');
      onClose();
    },
    onError: (e) => {
      if (e instanceof ApiError && Array.isArray(e.details)) setErrors(Object.fromEntries(e.details.map((d) => [d.path, d.message])));
      toast.error(formErrorMessage(e));
    },
  });
  const role = data.roles.find((r) => r.code === form.roleCode);
  const viewer = isViewerCode(form.roleCode);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{user ? `Edit ${user.fullName}` : 'New user'}</DialogTitle>
          <DialogDescription>
            Fields marked * are required. Changing the role or deactivating signs the user out.
          </DialogDescription>
        </DialogHeader>
        <form
          id="user-form"
          className="space-y-3"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const missing = {};
            if (!user && !form.username.trim()) missing.username = 'Username is required';
            if (!form.fullName.trim()) missing.fullName = 'Full name is required';
            if (!user && !form.password) missing.password = 'Initial password is required';
            setErrors(missing);
            if (Object.keys(missing).length) return;
            save.mutate();
          }}
        >
          {!user && (
            <div className="space-y-1">
              <Label htmlFor="u-username" required>
                Username
              </Label>
              <Input id="u-username" value={form.username} onChange={(e) => set('username', e.target.value)} autoComplete="off" aria-invalid={!!errors.username || undefined} />
              {errors.username && <p className="text-xs text-sev-critical">{errors.username}</p>}
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="u-name" required>
              Full name
            </Label>
            <Input id="u-name" value={form.fullName} onChange={(e) => set('fullName', e.target.value)} aria-invalid={!!errors.fullName || undefined} />
            {errors.fullName && <p className="text-xs text-sev-critical">{errors.fullName}</p>}
          </div>
          <div className="space-y-1">
            <Label htmlFor="u-email">Email</Label>
            <Input id="u-email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
            {errors.email && <p className="text-xs text-sev-critical">{errors.email}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label required>Role</Label>
              <Select value={viewer ? 'VIEWER' : form.roleCode} onValueChange={(v) => set('roleCode', v === 'VIEWER' && viewer ? form.roleCode : v)} disabled={isSelf}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {data.roles
                    .filter((r) => !isViewerCode(r.code))
                    .map((r) => (
                      <SelectItem key={r.id} value={r.code}>
                        {r.name}
                      </SelectItem>
                    ))}
                  <SelectItem value="VIEWER">Viewer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="u-team">Team</Label>
              <Input id="u-team" list="u-team-list" value={form.teamName} onChange={(e) => set('teamName', e.target.value)} placeholder="Pick or type a team" autoComplete="off" />
              <datalist id="u-team-list">
                {data.teams.map((t) => (
                  <option key={t.id} value={t.name} />
                ))}
              </datalist>
              {errors.teamName && <p className="text-xs text-sev-critical">{errors.teamName}</p>}
            </div>
          </div>
          {viewer ? (
            <fieldset className="space-y-1.5" disabled={isSelf}>
              <legend className="mb-1.5 text-sm font-medium">
                Viewer access <span className="text-sev-critical">*</span>
              </legend>
              <div role="radiogroup" aria-label="Viewer access" className="space-y-1.5">
                {VIEWER_ACCESS.filter((v) => data.roles.some((r) => r.code === v.code)).map((v) => {
                  const checked = form.roleCode === v.code;
                  return (
                    <button
                      key={v.code}
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      onClick={() => set('roleCode', v.code)}
                      className={cn(
                        'flex w-full items-start gap-2.5 rounded-md border px-3 py-2 text-left transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-60',
                        checked ? 'border-primary bg-primary/5' : 'hover:bg-muted/60',
                      )}
                    >
                      <span className={cn('mt-0.5 grid size-4 shrink-0 place-content-center rounded-[4px] border', checked ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}>
                        {checked && <Check className="size-3.5" />}
                      </span>
                      <span>
                        <span className="block text-sm font-medium">{v.label}</span>
                        <span className="block text-xs text-muted-foreground">{v.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : (
            role && <p className="text-xs text-muted-foreground">{role.description}</p>
          )}
          <div className="space-y-1">
            <Label htmlFor="u-pw" required={!user}>
              {user ? 'Reset password' : 'Initial password'}
            </Label>
            <Input id="u-pw" type="password" value={form.password} onChange={(e) => set('password', e.target.value)} autoComplete="new-password" aria-invalid={!!errors.password || undefined} />
            <p className={cn('text-xs', errors.password ? 'text-sev-critical' : 'text-muted-foreground')}>
              {errors.password ?? `${user ? 'Leave empty to keep the current password. ' : ''}At least 10 characters with upper- and lower-case letters and a digit or symbol.`}
            </p>
          </div>
          {user && (
            <label className={cn('flex items-center justify-between gap-4 text-sm', isSelf && 'opacity-60')}>
              <span>Account active</span>
              <Switch checked={form.isActive} onCheckedChange={(v) => set('isActive', v)} disabled={isSelf} />
            </label>
          )}
          {isSelf && <p className="text-xs text-muted-foreground">You cannot change your own role or deactivate your own account.</p>}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="user-form" disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" />}
            {user ? 'Save changes' : 'Create user'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Delete (2026-12-09): the server checks whether the user has any history first.
 * None → removed for good; some → hidden, name kept in history, username reserved.
 */
function DeleteUserDialog({ user, onClose }) {
  const qc = useQueryClient();
  const check = useQuery({ queryKey: ['users', user.id, 'delete-check'], queryFn: () => api.get(`/users/${user.id}/delete-check`), retry: false, gcTime: 0 });
  const remove = useMutation({
    mutationFn: () => api.delete(`/users/${user.id}`),
    onSuccess: async () => {
      // exact: the open delete-check query would otherwise refetch and 404.
      await qc.invalidateQueries({ queryKey: ['users'], exact: true });
      toast.success(`${user.fullName} deleted`);
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const mode = check.data?.mode;
  return (
    <AlertDialog open onOpenChange={(o) => !remove.isPending && !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {user.fullName}?</AlertDialogTitle>
          <AlertDialogDescription>
            {check.isLoading && 'Checking the account history…'}
            {check.error && errorMessage(check.error)}
            {mode === 'remove' && 'This account has never signed in or changed any data, so it is removed for good.'}
            {mode === 'hide' &&
              `This account has history, so it leaves this list and can no longer sign in, but its name stays in history marked "(deleted)". The username ${user.username} cannot be used again.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
          <Button variant="destructive" onClick={() => remove.mutate()} disabled={!mode || remove.isPending}>
            {remove.isPending && <Loader2 className="animate-spin" />}
            Delete user
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const isLocked = (u) => !!u.lockedUntil && new Date(u.lockedUntil) > new Date();

export function UsersPage() {
  const qc = useQueryClient();
  const { user: me } = useAuth();
  const q = useQuery({ queryKey: ['users'], queryFn: () => api.get('/users') });
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const unlock = useMutation({
    mutationFn: (u) => api.patch(`/users/${u.id}`, { unlock: true }),
    onSuccess: async (_r, u) => {
      await qc.invalidateQueries({ queryKey: ['users'] });
      toast.success(`${u.fullName} can sign in again`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <>
      <PageHeader
        title="User Management"
        description="Accounts and roles. Viewers have read-only access."
        actions={
          q.data && (
            <Button size="sm" onClick={() => setEditing('new')}>
              <Plus />
              New user
            </Button>
          )
        }
      />
      <div className="space-y-4">
        <div className="rounded-lg border bg-card">
          <DataTable
            minWidth={820}
            columns={[
              {
                key: 'name',
                header: 'User',
                cell: (u) => (
                  <div>
                    <div className="font-medium">{u.fullName}</div>
                    <div className="text-xs text-muted-foreground">
                      {u.username}
                      {u.email ? ` · ${u.email}` : ''}
                    </div>
                  </div>
                ),
              },
              { key: 'role', header: 'Role', cell: (u) => <span className={cn('rounded-sm px-1.5 py-0.5 text-xs font-medium', u.role.code === 'ADMIN' ? 'bg-primary text-primary-foreground' : u.role.code === 'CAPACITY' ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground')}>{u.role.name}</span> },
              { key: 'team', header: 'Team', cell: (u) => u.team?.name ?? <span className="text-muted-foreground">—</span> },
              {
                key: 'status',
                header: 'Status',
                cell: (u) => (
                  <div className="text-xs">
                    <span className={u.isActive ? 'text-st-completed' : 'text-muted-foreground'}>{u.isActive ? 'Active' : 'Deactivated'}</span>
                    {isLocked(u) && (
                      <div className="text-sev-critical">
                        Locked after failed sign-ins until {new Date(u.lockedUntil).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    )}
                  </div>
                ),
              },
              { key: 'login', header: 'Last sign-in', cell: (u) => <span className="num text-xs">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'Never'}</span> },
              {
                key: 'edit',
                header: <span className="sr-only">Actions</span>,
                cell: (u) => (
                  <div className="flex justify-end gap-1.5">
                    {isLocked(u) && (
                      <Button variant="outline" size="xs" disabled={unlock.isPending && unlock.variables?.id === u.id} onClick={() => unlock.mutate(u)}>
                        <LockOpen />
                        Unlock
                      </Button>
                    )}
                    <Button variant="outline" size="xs" onClick={() => setEditing(u)}>
                      Edit
                    </Button>
                    {u.id !== me?.id && (
                      <Button variant="outline" size="xs" className="text-sev-critical hover:text-sev-critical" onClick={() => setDeleting(u)} aria-label={`Delete ${u.fullName}`}>
                        <Trash2 />
                        Delete
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
            rows={q.data?.users}
            rowKey={(u) => u.id}
            loading={q.isLoading}
            error={q.error}
            onRetry={() => q.refetch()}
          />
        </div>
        {q.data && (
          <Panel title="Roles" description="What each role can do. Viewer report access can be switched in Settings → Viewer access.">
            <div className="grid gap-4 md:grid-cols-3">
              {q.data.roles.map((r) => (
                <div key={r.id}>
                  <div className="text-sm font-medium">{r.name}</div>
                  <p className="mb-2 text-xs text-muted-foreground">{r.description}</p>
                  <ul className="space-y-0.5 font-mono text-[11px] text-muted-foreground">
                    {r.permissions.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Panel>
        )}
      </div>
      {editing && q.data && <UserDialog data={q.data} user={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteUserDialog user={deleting} onClose={() => setDeleting(null)} />}
    </>
  );
}
