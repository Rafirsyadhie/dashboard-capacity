import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, LockOpen, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { DataTable } from '@/components/common/DataTable';
import { PageHeader, Panel } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { api, ApiError, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

interface UserRow {
  id: number;
  username: string;
  fullName: string;
  email: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  lockedUntil: string | null;
  createdAt: string;
  role: { id: number; code: string; name: string };
  team: { id: number; name: string } | null;
}
interface UsersData {
  users: UserRow[];
  roles: { id: number; code: string; name: string; description: string | null; permissions: string[] }[];
  teams: { id: number; name: string }[];
}

function UserDialog({ data, user, onClose }: { data: UsersData; user: UserRow | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { user: me } = useAuth();
  const isSelf = user?.id === me?.id;
  const [form, setForm] = useState({
    username: user?.username ?? '',
    fullName: user?.fullName ?? '',
    email: user?.email ?? '',
    roleId: String(user?.role.id ?? data.roles.find((r) => r.code === 'VIEWER')?.id ?? ''),
    teamId: user?.team ? String(user.team.id) : 'none',
    isActive: user?.isActive ?? true,
    password: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof typeof form, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));
  const save = useMutation({
    mutationFn: () => {
      const base = { fullName: form.fullName, email: form.email || null, roleId: Number(form.roleId), teamId: form.teamId === 'none' ? null : Number(form.teamId) };
      if (user) return api.patch(`/users/${user.id}`, { ...base, isActive: form.isActive, ...(form.password ? { password: form.password } : {}) });
      return api.post('/users', { ...base, username: form.username, password: form.password });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['users'] });
      toast.success(user ? 'User updated' : 'User created');
      onClose();
    },
    onError: (e) => {
      if (e instanceof ApiError && Array.isArray(e.details)) setErrors(Object.fromEntries((e.details as { path: string; message: string }[]).map((d) => [d.path, d.message])));
      toast.error(errorMessage(e));
    },
  });
  const role = data.roles.find((r) => String(r.id) === form.roleId);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{user ? `Edit ${user.fullName}` : 'New user'}</DialogTitle>
          <DialogDescription>
            {user ? 'Full name and Role are required (marked *).' : 'Username, Full name, Role and Initial password are required (marked *).'} Role changes and deactivation sign the user out immediately. All changes are written to the audit log.
          </DialogDescription>
        </DialogHeader>
        <form
          id="user-form"
          className="space-y-3"
          noValidate
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            const missing: Record<string, string> = {};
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
              <Select value={form.roleId} onValueChange={(v) => set('roleId', v)} disabled={isSelf}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {data.roles.map((r) => (
                    <SelectItem key={r.id} value={String(r.id)}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Team</Label>
              <Select value={form.teamId} onValueChange={(v) => set('teamId', v)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No team</SelectItem>
                  {data.teams.map((t) => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {role && <p className="text-xs text-muted-foreground">{role.description}</p>}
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

const isLocked = (u: UserRow) => !!u.lockedUntil && new Date(u.lockedUntil) > new Date();

export function UsersPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['users'], queryFn: () => api.get<UsersData>('/users') });
  const [editing, setEditing] = useState<UserRow | null | 'new'>(null);
  const unlock = useMutation({
    mutationFn: (u: UserRow) => api.patch(`/users/${u.id}`, { unlock: true }),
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
        description="Accounts and roles. Viewers (other internal teams) have read-only access that the API enforces."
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
                        Locked after failed sign-ins until {new Date(u.lockedUntil!).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    )}
                  </div>
                ),
              },
              { key: 'login', header: 'Last sign-in', cell: (u) => <span className="num text-xs">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'Never'}</span> },
              {
                key: 'edit',
                header: <span className="sr-only">Edit</span>,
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
    </>
  );
}
