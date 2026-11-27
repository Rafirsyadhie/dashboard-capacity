import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ErrorState, Panel } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { api, errorMessage } from '@/lib/api';
import { PRIORITY_LABEL, type Priority } from '@/lib/format';
import { DefaultHint, NumField } from './PhaseRulesCard';

/** Same shape as PatchingScoring on the server (domain/patching-scoring.ts). */
type PatchingScoring = {
  points: {
    sla: { PASSED: number; WITHIN_30: number; NO_DATE: number; LATER: number };
    cisa: { critical: number; high: number; medium: number; low: number; other: number };
    noTindakLanjut: number;
    timelinePassed: number;
    unmappedStatus: number;
  };
  cutoffs: { critical: number; high: number; medium: number };
};
type ScoringData = PatchingScoring & { defaults: PatchingScoring };
interface Preview {
  total: number;
  priorityMoves: { from: Priority; to: Priority; count: number }[];
}

/** Path into PatchingScoring, e.g. "points.sla.PASSED" or "cutoffs.high". */
const get = (s: PatchingScoring, path: string): number => path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], s) as number;
function set(s: PatchingScoring, path: string, v: number): PatchingScoring {
  const next = structuredClone(s);
  const keys = path.split('.');
  const last = keys.pop()!;
  (keys.reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], next) as Record<string, number>)[last] = v;
  return next;
}

const GROUPS: { title: string; rows: { path: string; label: string; note?: string }[] }[] = [
  {
    title: 'SLA due',
    rows: [
      { path: 'points.sla.PASSED', label: 'SLA due already passed' },
      { path: 'points.sla.WITHIN_30', label: 'Due within 30 days' },
      { path: 'points.sla.LATER', label: 'Due later' },
      { path: 'points.sla.NO_DATE', label: 'No SLA date', note: 'First Seen or sla_cisa empty' },
    ],
  },
  {
    title: 'priority_cisa',
    rows: [
      { path: 'points.cisa.critical', label: 'Critical' },
      { path: 'points.cisa.high', label: 'High' },
      { path: 'points.cisa.medium', label: 'Medium' },
      { path: 'points.cisa.low', label: 'Low' },
      { path: 'points.cisa.other', label: 'Blank or another value' },
    ],
  },
  {
    title: 'Follow-up',
    rows: [
      { path: 'points.noTindakLanjut', label: 'Tindak Lanjut blank' },
      { path: 'points.timelinePassed', label: 'Timeline passed' },
      { path: 'points.unmappedStatus', label: 'Status not recognised' },
    ],
  },
];
const POINT_PATHS = GROUPS.flatMap((g) => g.rows.map((r) => r.path));
const CUTOFFS = [
  { path: 'cutoffs.critical', label: 'Critical' },
  { path: 'cutoffs.high', label: 'High' },
  { path: 'cutoffs.medium', label: 'Medium' },
];

function scoringError(s: PatchingScoring): string | null {
  if (POINT_PATHS.some((p) => !Number.isInteger(get(s, p)) || get(s, p) < 0 || get(s, p) > 100)) return 'Points must be whole numbers from 0 to 100.';
  const c = s.cutoffs;
  if ([c.critical, c.high, c.medium].some((v) => !Number.isInteger(v) || v < 1 || v > 100)) return 'Cut-offs must be whole numbers from 1 to 100.';
  if (!(c.medium < c.high && c.high < c.critical)) return 'Cut-offs must increase: Medium < High < Critical.';
  return null;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const SECTION_TITLE = 'text-xs font-semibold tracking-wide text-muted-foreground uppercase';

export function PatchingScoringTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['patching-scoring'], queryFn: () => api.get<ScoringData>('/settings/patching-scoring') });
  const [form, setForm] = useState<PatchingScoring | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  useEffect(() => {
    if (q.data) setForm({ points: structuredClone(q.data.points), cutoffs: { ...q.data.cutoffs } });
  }, [q.data]);
  const check = useMutation({
    mutationFn: () => api.post<Preview>('/settings/patching-scoring/preview', form!),
    onSuccess: setPreview,
    onError: (e) => toast.error(errorMessage(e)),
  });
  const save = useMutation({
    mutationFn: () => api.put<{ changed: unknown[] }>('/settings/patching-scoring', form!),
    onSuccess: async (r) => {
      setPreview(null);
      await qc.invalidateQueries();
      toast.success(r.changed.length ? 'Patching recommendation rules saved; every finding uses them now' : 'No changes to save');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!form || !q.data) return <p className="p-4 text-sm text-muted-foreground">Loading…</p>;

  const defaults = q.data.defaults;
  const saved: PatchingScoring = { points: q.data.points, cutoffs: q.data.cutoffs };
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const error = scoringError(form);
  const isDefault = JSON.stringify(form) === JSON.stringify(defaults);
  const change = (path: string, v: string) => setForm((f) => f && set(f, path, v === '' ? Number.NaN : Number(v)));
  const cutoffOrderBad = !(form.cutoffs.medium < form.cutoffs.high && form.cutoffs.high < form.cutoffs.critical);
  const field = (path: string, label: string, min = 0, orderBad = false) => {
    const v = get(form, path);
    return <NumField value={v} defaultValue={get(defaults, path)} onChange={(s) => change(path, s)} label={label} invalid={orderBad || !Number.isInteger(v) || v < min || v > 100} disabled={save.isPending} />;
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        How a Patching finding’s priority is worked out. Separate from the EOS recommendation rules. Changes apply to every finding as soon as they are saved and are recorded in the audit log.
      </p>
      <Panel
        title="Patching score points"
        description="Points added to a finding’s priority score when the condition applies. The total is capped at 100; a Resolved finding (Status Done and vuln_status CLOSED) always scores 0."
        actions={
          <Button variant="ghost" size="sm" onClick={() => setForm(structuredClone({ points: defaults.points, cutoffs: defaults.cutoffs }))} disabled={save.isPending || isDefault}>
            <RotateCcw /> Reset to defaults
          </Button>
        }
      >
        <div className="grid gap-5 lg:grid-cols-3">
          {GROUPS.map((g) => (
            <section key={g.title} className="min-w-0 space-y-2">
              <h3 className={SECTION_TITLE}>{g.title}</h3>
              <ul className="divide-y rounded-md border text-sm">
                {g.rows.map((r) => (
                  <li key={r.path} className="flex min-h-11 items-center gap-3 px-3 py-1.5">
                    <div className="min-w-0 flex-1">
                      <div>
                        {r.label}
                        <DefaultHint value={get(form, r.path)} defaultValue={get(defaults, r.path)} />
                      </div>
                      {r.note && <div className="text-xs text-muted-foreground">{r.note}</div>}
                    </div>
                    <span className="flex shrink-0 items-center gap-1 text-muted-foreground">+{field(r.path, `Points: ${g.title}, ${r.label}`)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section className="mt-6 space-y-2">
          <h3 className={SECTION_TITLE}>Priority cut-offs</h3>
          <ul className="grid gap-2 text-sm sm:grid-cols-4">
            {CUTOFFS.map((c) => (
              <li key={c.path} className="flex min-h-11 items-center justify-between gap-3 rounded-md border px-3 py-1.5">
                <span>
                  {c.label} from score
                  <DefaultHint value={get(form, c.path)} defaultValue={get(defaults, c.path)} />
                </span>
                {field(c.path, `${c.label} priority from score`, 1, cutoffOrderBad)}
              </li>
            ))}
            <li className="flex min-h-11 items-center rounded-md border border-dashed px-3 py-1.5 text-muted-foreground">Low: below {Number.isFinite(form.cutoffs.medium) ? form.cutoffs.medium : '—'}</li>
          </ul>
        </section>
        {error && <p role="alert" className="mt-3 text-xs text-destructive">{error}</p>}
      </Panel>

      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={!dirty || save.isPending} onClick={() => setForm(structuredClone(saved))}>
          Discard changes
        </Button>
        <Button disabled={!dirty || !!error || save.isPending || check.isPending} onClick={() => check.mutate()}>
          {check.isPending && <Loader2 className="animate-spin" />}
          Save patching rules…
        </Button>
      </div>

      <AlertDialog open={!!preview} onOpenChange={(o) => !save.isPending && !o && setPreview(null)}>
        <AlertDialogContent className="sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Save the patching recommendation rules?</AlertDialogTitle>
            <AlertDialogDescription>
              All {plural(preview?.total ?? 0, 'finding')} use the new points and cut-offs straight away. The change is recorded in the audit log.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {preview &&
            (preview.priorityMoves.length === 0 ? (
              <p className="rounded-md border px-3 py-2 text-sm text-muted-foreground">No finding changes priority today.</p>
            ) : (
              <div className="text-sm">
                <h3 className="mb-1 text-xs font-medium text-muted-foreground">Priority changes</h3>
                <ul className="max-h-64 divide-y overflow-y-auto rounded-md border scrollbar-thin">
                  {[...preview.priorityMoves]
                    .sort((a, b) => b.count - a.count)
                    .map((m) => (
                      <li key={`${m.from}${m.to}`} className="flex items-baseline justify-between gap-3 px-3 py-1.5">
                        <span>
                          {PRIORITY_LABEL[m.from]} → <span className="font-medium">{PRIORITY_LABEL[m.to]}</span>
                        </span>
                        <span className="tabular-nums text-muted-foreground">{plural(m.count, 'finding')}</span>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={save.isPending}>Cancel</AlertDialogCancel>
            <Button onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending && <Loader2 className="animate-spin" />}
              Save
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
