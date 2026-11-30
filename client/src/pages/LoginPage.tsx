import { Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { PasswordInput } from '@/components/common/PasswordInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const state = location.state as { from?: string; fromUser?: string | null } | null;
  // Return to the page the session ended on only for the same user (or a link opened before
  // anyone signed in); anyone else starts on their own start page.
  const target = (u: { username: string }) => (state?.from && (!state.fromUser || state.fromUser === u.username) ? state.from : '/');

  if (user) return <Navigate to={target(user)} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const signedIn = await login(username.trim(), password);
      navigate(target(signedIn), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-2.5">
          <svg viewBox="0 0 32 32" className="size-9" aria-hidden>
            <rect width="32" height="32" rx="7" fill="#16304f" />
            <path d="M10 22V10h5.5a3.5 3.5 0 0 1 0 7H10" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="23" cy="21" r="3" fill="#e5a33a" />
          </svg>
          <div className="leading-tight">
            <div className="font-semibold text-white">PAC-MAN Monitoring</div>
            <div className="text-xs">Patching And Capacity Management</div>
          </div>
        </div>
        <div className="max-w-md">
          <p className="text-2xl font-semibold leading-snug text-white">Operating systems, databases and hardware approaching End of Support — in one place.</p>
          <ul className="mt-6 space-y-2.5 text-sm">
            <li>What is approaching or past EOS, and what needs attention first.</li>
            <li>Which action to take, when to start it, and the risk of waiting.</li>
            <li>How far each mitigation has progressed.</li>
          </ul>
        </div>
        <p className="text-xs text-sidebar-foreground/70">Internal application. Access is logged.</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5" noValidate>
          <div>
            <h1 className="text-xl font-semibold">Sign in</h1>
            <p className="mt-1 text-sm text-muted-foreground">Use your PAC-MAN Monitoring account.</p>
          </div>
          {error && (
            <div role="alert" className="rounded-md border border-sev-critical/30 bg-sev-critical-soft px-3 py-2 text-sm text-sev-critical">
              {error}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="username">Username</Label>
            <Input id="username" autoComplete="username" autoFocus value={username} onChange={(e) => setUsername(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <PasswordInput id="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <Button type="submit" className="w-full" disabled={busy || !username || !password}>
            {busy && <Loader2 className="animate-spin" />}
            Sign in
          </Button>
        </form>
      </div>
    </div>
  );
}
