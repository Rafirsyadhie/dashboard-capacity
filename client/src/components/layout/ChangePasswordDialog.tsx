import { useMutation } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, errorMessage } from '@/lib/api';

/** Mirrors the server policy in server/src/auth/password.ts; the server stays the authority. */
function policyError(pw: string): string | null {
  if (pw.length < 10) return 'At least 10 characters';
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw)) return 'Use both upper- and lower-case letters';
  if (!/[\d\W_]/.test(pw)) return 'Include a digit or symbol';
  return null;
}

export function ChangePasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const reset = () => {
    setCurrent('');
    setNext('');
    setConfirm('');
    setTouched(false);
    setServerError(null);
  };

  const save = useMutation({
    mutationFn: () => api.post('/auth/change-password', { currentPassword: current, newPassword: next }),
    onSuccess: () => {
      toast.success('Password changed. Any other signed-in sessions were signed out.');
      reset();
      onOpenChange(false);
    },
    onError: (e) => setServerError(errorMessage(e)),
  });

  const policy = next ? policyError(next) : null;
  const mismatch = confirm.length > 0 && confirm !== next;
  const canSubmit = !!current && !!next && !policy && confirm === next && !save.isPending;
  const required = (value: string, label: string) => touched && !value && <p className="text-xs text-sev-critical">{label} is required</p>;

  function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    setServerError(null);
    if (canSubmit) save.mutate();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>All fields are required (marked *). You stay signed in here. Other browsers where you are signed in will be signed out.</DialogDescription>
        </DialogHeader>
        <form id="change-password" onSubmit={submit} className="space-y-3" noValidate>
          {serverError && (
            <div role="alert" className="rounded-md border border-sev-critical/30 bg-sev-critical-soft px-3 py-2 text-sm text-sev-critical">
              {serverError}
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="pw-current" required>
              Current password
            </Label>
            <Input id="pw-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} aria-invalid={(touched && !current) || undefined} autoFocus />
            {required(current, 'Current password')}
          </div>
          <div className="space-y-1">
            <Label htmlFor="pw-new" required>
              New password
            </Label>
            <Input id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} aria-invalid={(touched && !next) || ((touched || next.length > 0) && !!policy)} aria-describedby="pw-rules" />
            <p id="pw-rules" className={(touched && !next) || (policy && (touched || next.length > 0)) ? 'text-xs text-sev-critical' : 'text-xs text-muted-foreground'}>
              {touched && !next ? 'New password is required' : policy && (touched || next.length > 0) ? policy : 'At least 10 characters, upper- and lower-case letters, and a digit or symbol.'}
            </p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="pw-confirm" required>
              Confirm new password
            </Label>
            <Input id="pw-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={mismatch || (touched && !confirm)} />
            {required(confirm, 'Confirm new password')}
            {mismatch && <p className="text-xs text-sev-critical">The passwords do not match.</p>}
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="change-password" disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" />}
            Change password
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
