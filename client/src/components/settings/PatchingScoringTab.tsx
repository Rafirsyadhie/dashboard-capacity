import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, RotateCcw } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { ErrorState, Panel } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { api, errorMessage } from '@/lib/api';
import { formatDate, PRIORITY_LABEL, type Priority } from '@/lib/format';
import { SLA_PHASE_LABEL, type PatchingPriorityRules, type PatchingSlaPhase } from '@/lib/patching';
import { cn } from '@/lib/utils';
import { DefaultHint, NumField } from './PhaseRulesCard';

type Rules = PatchingPriorityRules;
type RulesData = Rules & { defaults: Rules };
interface Preview {
  total: number;
  priorityMoves: { from: Priority; to: Priority; count: number }[];
}

// sla_ciso is always 180 days (decided 2026-11-27): the SLA due is ~5.9 months after First Seen.
const MONTH_DAYS = 30.4375;
const SLA_DAYS = 180;
const SLA_MONTHS = SLA_DAYS / MONTH_DAYS;
const DAY = 86_400_000;

/** Path into the rules, e.g. "points.phase.URGENT" or "timing.startMonths". */
const get = (s: Rules, path: string): number => path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], s) as number;
function set(s: Rules, path: string, v: number): Rules {
  const next = structuredClone(s);
  const keys = path.split('.');
  const last = keys.pop()!;
  (keys.reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], next) as Record<string, number>)[last] = v;
  return next;
}
const strip = (d: Rules): Rules => ({ phases: d.phases, timing: d.timing, points: d.points, cutoffs: d.cutoffs });

const POINT_GROUPS: { title: string; rows: { path: string; label: string; note?: string }[] }[] = [
  {
    title: 'SLA phase',
    rows: [
      { path: 'points.phase.PASSED', label: 'SLA overdue', note: 'SLA due date has passed' },
      { path: 'points.phase.URGENT', label: 'Urgent' },
      { path: 'points.phase.UPCOMING', label: 'Upcoming' },
      { path: 'points.phase.PLANNED', label: 'Planned' },
      { path: 'points.phase.NO_DATE', label: 'No SLA date', note: 'First Seen or sla_ciso empty' },
    ],
  },
  {
    title: 'priority_ciso',
    rows: [
      { path: 'points.ciso.critical', label: 'Critical' },
      { path: 'points.ciso.high', label: 'High' },
      { path: 'points.ciso.medium', label: 'Medium' },
      { path: 'points.ciso.low', label: 'Low' },
      { path: 'points.ciso.other', label: 'Blank or another value' },
    ],
  },
  {
    title: 'Follow-up',
    rows: [
      { path: 'points.noTindakLanjut', label: 'Tindak Lanjut blank' },
      { path: 'points.timelinePassed', label: 'Timeline missed', note: 'Timeline passed, Status not Done' },
      { path: 'points.startPassedNotStarted', label: 'Start overdue', note: 'The suggested start has passed and work has not started' },
      { path: 'points.unmappedStatus', label: 'Status not recognised' },
    ],
  },
];
const POINT_PATHS = POINT_GROUPS.flatMap((g) => g.rows.map((r) => r.path));
const CUTOFFS = [
  { path: 'cutoffs.critical', label: 'Critical' },
  { path: 'cutoffs.high', label: 'High' },
  { path: 'cutoffs.medium', label: 'Medium' },
];

const whole = (v: number, min: number, max: number) => Number.isInteger(v) && v >= min && v <= max;

function phasesError(r: Rules): string | null {
  const { upcomingFromMonths: up, urgentFromMonths: urg } = r.phases;
  if (!whole(up, 1, 5) || !whole(urg, 1, 5)) return 'Phase months must be whole numbers from 1 to 5 (the SLA ends about 6 months after First Seen).';
  if (up >= urg) return 'Upcoming must start before Urgent.';
  return null;
}
function timingError(r: Rules): string | null {
  const t = r.timing;
  if (!whole(t.startMonths, 0, 5) || !whole(t.criticalEarlierMonths, 0, 5)) return 'Months must be whole numbers from 0 to 5.';
  if (t.criticalEarlierMonths > t.startMonths) return 'Starting earlier for Critical or High cannot go before First Seen.';
  if (!whole(t.finishBufferDays, 0, 179)) return 'The finish buffer must be a whole number of days from 0 to 179.';
  return null;
}
function pointsError(r: Rules): string | null {
  if (POINT_PATHS.some((p) => !whole(get(r, p), 0, 100))) return 'Points must be whole numbers from 0 to 100.';
  const c = r.cutoffs;
  if ([c.critical, c.high, c.medium].some((v) => !whole(v, 1, 100))) return 'Cut-offs must be whole numbers from 1 to 100.';
  if (!(c.medium < c.high && c.high < c.critical)) return 'Cut-offs must increase: Medium < High < Critical.';
  return null;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const SECTION_TITLE = 'text-xs font-semibold tracking-wide text-muted-foreground uppercase';
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
function addMonthsUtc(d: Date, months: number): Date {
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(d.getUTCDate(), lastDay)));
}
const todayIso = () => {
  const n = new Date();
  return isoDay(new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())));
};
/** Four months ago: Upcoming with the defaults. */
function defaultExampleFirstSeen(): string {
  const n = new Date();
  return isoDay(new Date(Date.UTC(n.getFullYear(), n.getMonth() - 4, n.getDate())));
}

/** Same rule as slaPhaseSql on the server. */
function phaseOf(firstSeen: Date, today: Date, r: Rules): PatchingSlaPhase {
  const since = Math.round((today.getTime() - firstSeen.getTime()) / DAY);
  if (since > SLA_DAYS) return 'PASSED';
  if (since >= r.phases.urgentFromMonths * MONTH_DAYS) return 'URGENT';
  if (since >= r.phases.upcomingFromMonths * MONTH_DAYS) return 'UPCOMING';
  return 'PLANNED';
}

const PHASE_TONE: Record<string, string> = {
  PLANNED: 'bg-sev-low-soft text-sev-low',
  UPCOMING: 'bg-sev-medium-soft text-sev-medium',
  URGENT: 'bg-sev-high-soft text-sev-high',
  PASSED: 'bg-sev-critical text-white',
};
const PHASE_TEXT: Record<string, string> = { PLANNED: 'text-sev-low', UPCOMING: 'text-sev-medium', URGENT: 'text-sev-high', PASSED: 'text-sev-critical' };

export function PatchingScoringTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['patching-scoring'], queryFn: () => api.get<RulesData>('/settings/patching-scoring') });
  const [form, setForm] = useState<Rules | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [exampleFirstSeen, setExampleFirstSeen] = useState(defaultExampleFirstSeen);
  useEffect(() => {
    if (q.data) setForm(structuredClone(strip(q.data)));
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

  const defaults = strip(q.data.defaults);
  const saved = strip(q.data);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const phErr = phasesError(form);
  const tErr = timingError(form);
  const pErr = pointsError(form);
  const invalid = !!(phErr || tErr || pErr);
  const change = (path: string, v: string) => setForm((f) => f && set(f, path, v === '' ? Number.NaN : Number(v)));
  const resetGroup = (key: keyof Rules) => setForm((f) => f && { ...f, [key]: structuredClone(defaults[key]) });
  const sameAsDefault = (key: keyof Rules) => JSON.stringify(form[key]) === JSON.stringify(defaults[key]);
  const field = (path: string, label: string, invalidField = false) => {
    const v = get(form, path);
    return <NumField value={v} defaultValue={get(defaults, path)} onChange={(s) => change(path, s)} label={label} invalid={invalidField} disabled={save.isPending} />;
  };
  const hint = (path: string) => <DefaultHint value={get(form, path)} defaultValue={get(defaults, path)} />;
  const resetButton = (keys: (keyof Rules)[]) => (
    <Button variant="ghost" size="sm" onClick={() => keys.forEach(resetGroup)} disabled={save.isPending || keys.every(sameAsDefault)}>
      <RotateCcw /> Reset to defaults
    </Button>
  );

  const up = form.phases.upcomingFromMonths;
  const t = form.timing;
  const earlyStart = Math.max(0, t.startMonths - t.criticalEarlierMonths);
  const cutoffOrderBad = !(form.cutoffs.medium < form.cutoffs.high && form.cutoffs.high < form.cutoffs.critical);

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        How a Patching finding’s priority and timing are worked out, counted from its First Seen (sla_ciso is always 180 days, so the SLA due is about 6 months later). Separate from the EOS rules. Changes apply to every finding as soon as they are saved and are recorded in the audit log.
      </p>

      <Panel title="SLA phases and action timing" actions={resetButton(['phases', 'timing'])}>
        <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
          <section className="min-w-0 space-y-3">
            <div>
              <h3 className={SECTION_TITLE}>SLA phases</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">Months since First Seen. The phase gives most of a finding’s priority score.</p>
            </div>
            <PhaseBar rules={form} bad={!!phErr} />
            <ul className="divide-y rounded-md border text-sm">
              <PhaseRow phase="PLANNED" points={form.points.phase.PLANNED}>
                from First Seen, under {Number.isFinite(up) ? up : '—'} months
              </PhaseRow>
              <PhaseRow phase="UPCOMING" points={form.points.phase.UPCOMING}>
                from month {field('phases.upcomingFromMonths', 'Upcoming from month', !!phErr)}
                {hint('phases.upcomingFromMonths')}
              </PhaseRow>
              <PhaseRow phase="URGENT" points={form.points.phase.URGENT}>
                from month {field('phases.urgentFromMonths', 'Urgent from month', !!phErr)} until the SLA due
                {hint('phases.urgentFromMonths')}
              </PhaseRow>
              <PhaseRow phase="PASSED" points={form.points.phase.PASSED}>
                after the SLA due (First Seen + 180 days)
              </PhaseRow>
            </ul>
            {phErr && <p role="alert" className="text-xs text-destructive">{phErr}</p>}
          </section>

          <div className="min-w-0 space-y-6">
            <section className="space-y-3">
              <h3 className={SECTION_TITLE}>Action timing</h3>
              <ul className="space-y-3 text-sm">
                <li className="flex gap-2">
                  <Marker className="border-t-foreground" />
                  <div className="leading-8">
                    Start patching {field('timing.startMonths', 'Start months after First Seen', !!tErr)} months after First Seen{hint('timing.startMonths')}
                  </div>
                </li>
                <li className="flex gap-2">
                  <Marker className="border-t-sev-critical" />
                  <div className="leading-8">
                    {field('timing.criticalEarlierMonths', 'Months earlier when priority_ciso is Critical or High', !!tErr)} months earlier when priority_ciso is Critical or High
                    {hint('timing.criticalEarlierMonths')}
                    <span className="block text-xs leading-5 text-muted-foreground">= month {Number.isFinite(earlyStart) ? earlyStart : '—'} after First Seen</span>
                  </div>
                </li>
                <li className="flex gap-2">
                  <Marker className="border-t-blue-600" />
                  <div className="leading-8">
                    Finish {field('timing.finishBufferDays', 'Finish days before the SLA due', !!tErr)} days before the SLA due{hint('timing.finishBufferDays')}
                  </div>
                </li>
              </ul>
              {tErr && <p role="alert" className="text-xs text-destructive">{tErr}</p>}
            </section>
            <Example rules={form} firstSeen={exampleFirstSeen} onFirstSeen={setExampleFirstSeen} invalid={!!(phErr || tErr)} />
          </div>
        </div>
      </Panel>

      <Panel
        title="Score points"
        description="Points added to a finding’s priority score when the condition applies. The total is capped at 100; a Completed finding (Status Done) always scores 0."
        actions={resetButton(['points', 'cutoffs'])}
      >
        <div className="grid gap-5 lg:grid-cols-3">
          {POINT_GROUPS.map((g) => (
            <section key={g.title} className="min-w-0 space-y-2">
              <h3 className={SECTION_TITLE}>{g.title}</h3>
              <ul className="divide-y rounded-md border text-sm">
                {g.rows.map((r) => {
                  const v = get(form, r.path);
                  return (
                    <li key={r.path} className="flex min-h-11 items-center gap-3 px-3 py-1.5">
                      <div className="min-w-0 flex-1">
                        <div>
                          {r.label}
                          {hint(r.path)}
                        </div>
                        {r.note && <div className="text-xs text-muted-foreground">{r.note}</div>}
                      </div>
                      <span className="flex shrink-0 items-center gap-1 text-muted-foreground">+{field(r.path, `Points: ${g.title}, ${r.label}`, !whole(v, 0, 100))}</span>
                    </li>
                  );
                })}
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
                  {hint(c.path)}
                </span>
                {field(c.path, `${c.label} priority from score`, cutoffOrderBad || !whole(get(form, c.path), 1, 100))}
              </li>
            ))}
            <li className="flex min-h-11 items-center rounded-md border border-dashed px-3 py-1.5 text-muted-foreground">Low: below {Number.isFinite(form.cutoffs.medium) ? form.cutoffs.medium : '—'}</li>
          </ul>
        </section>
        {pErr && <p role="alert" className="mt-3 text-xs text-destructive">{pErr}</p>}
      </Panel>

      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={!dirty || save.isPending} onClick={() => setForm(structuredClone(saved))}>
          Discard changes
        </Button>
        <Button disabled={!dirty || invalid || save.isPending || check.isPending} onClick={() => check.mutate()}>
          {check.isPending && <Loader2 className="animate-spin" />}
          Save patching rules…
        </Button>
      </div>

      <AlertDialog open={!!preview} onOpenChange={(o) => !save.isPending && !o && setPreview(null)}>
        <AlertDialogContent className="sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Save the patching recommendation rules?</AlertDialogTitle>
            <AlertDialogDescription>
              All {plural(preview?.total ?? 0, 'finding')} use the new phases, timing, points and cut-offs straight away. The change is recorded in the audit log.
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

/** First Seen (left) to the SLA due and beyond, with the phase bands and the action timing markers. */
function PhaseBar({ rules, bad }: { rules: Rules; bad: boolean }) {
  const span = SLA_MONTHS + 0.9; // a bit of "SLA passed" after the due date
  const pct = (m: number) => `${Math.min(100, Math.max(0, (m / span) * 100))}%`;
  const up = Math.min(Math.max(rules.phases.upcomingFromMonths || 0, 0), SLA_MONTHS);
  const urg = Math.min(Math.max(rules.phases.urgentFromMonths || 0, up), SLA_MONTHS);
  const t = rules.timing;
  const bands = [
    { key: 'PLANNED', from: 0, to: up },
    { key: 'UPCOMING', from: up, to: urg },
    { key: 'URGENT', from: urg, to: SLA_MONTHS },
    { key: 'PASSED', from: SLA_MONTHS, to: span },
  ];
  const markers = [
    { at: Math.max(0, (t.startMonths || 0) - (t.criticalEarlierMonths || 0)), label: 'Start, priority_ciso Critical or High', className: 'border-t-sev-critical' },
    { at: t.startMonths || 0, label: 'Start', className: 'border-t-foreground' },
    { at: SLA_MONTHS - (t.finishBufferDays || 0) / MONTH_DAYS, label: 'Finish', className: 'border-t-blue-600' },
  ];
  return (
    <div className="pt-3" aria-hidden>
      <div className="relative">
        {markers.map((m) => (
          <span key={m.label} title={m.label} className={cn('absolute -top-2.5 size-0 -translate-x-1/2 border-x-[5px] border-t-[7px] border-x-transparent', m.className)} style={{ left: pct(m.at) }} />
        ))}
        <div className={cn('relative h-9 overflow-hidden rounded-md border text-xs font-medium', bad && 'border-destructive')}>
          {bands.map((b) =>
            b.to > b.from ? (
              <div
                key={b.key}
                className={cn('absolute inset-y-0 flex items-center justify-center truncate border-r px-1 last:border-r-0', PHASE_TONE[b.key])}
                style={{ left: pct(b.from), width: `calc(${pct(b.to)} - ${pct(b.from)})` }}
              >
                <span className="truncate">{SLA_PHASE_LABEL[b.key as PatchingSlaPhase]}</span>
              </div>
            ) : null,
          )}
        </div>
        <div className="relative mt-1 h-4 text-[11px] text-muted-foreground tabular-nums">
          <span className="absolute left-0">First Seen</span>
          {[up, urg].map((m, i) => (
            <span key={i} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: pct(m) }}>
              {m} mo
            </span>
          ))}
          <span className="absolute -translate-x-1/2 whitespace-nowrap font-medium text-foreground" style={{ left: pct(SLA_MONTHS) }}>
            SLA due
          </span>
        </div>
      </div>
    </div>
  );
}

function PhaseRow({ phase, points, children }: { phase: string; points: number; children: ReactNode }) {
  return (
    <li className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5">
      <span className={cn('w-24 shrink-0 font-medium', PHASE_TEXT[phase])}>{SLA_PHASE_LABEL[phase as PatchingSlaPhase]}</span>
      <span className="min-w-0 flex-1 text-muted-foreground [&_input]:text-foreground">{children}</span>
      <span className="text-xs text-muted-foreground tabular-nums">+{Number.isFinite(points) ? points : '—'} pts</span>
    </li>
  );
}

function Marker({ className }: { className: string }) {
  return <span aria-hidden className={cn('mt-3 size-0 shrink-0 border-x-[5px] border-t-[7px] border-x-transparent', className)} />;
}

/** A worked example for a First Seen date: phase today, SLA due, start and finish dates. */
function Example({ rules, firstSeen, onFirstSeen, invalid }: { rules: Rules; firstSeen: string; onFirstSeen: (v: string) => void; invalid: boolean }) {
  const fs = firstSeen ? new Date(`${firstSeen}T00:00:00Z`) : null;
  let body: ReactNode = <p className="text-xs text-muted-foreground">{invalid ? 'Fix the phases and timing to see the example.' : 'Pick a First Seen date.'}</p>;
  if (fs && !Number.isNaN(fs.getTime()) && !invalid) {
    const today = new Date(`${todayIso()}T00:00:00Z`);
    const t = rules.timing;
    const due = isoDay(new Date(fs.getTime() + SLA_DAYS * DAY));
    const start = isoDay(addMonthsUtc(fs, t.startMonths));
    const startCritical = isoDay(addMonthsUtc(fs, Math.max(0, t.startMonths - t.criticalEarlierMonths)));
    const finish = isoDay(new Date(fs.getTime() + (SLA_DAYS - t.finishBufferDays) * DAY));
    const phase = phaseOf(fs, today, rules);
    const passed = (d: string) => (d < todayIso() ? <span className="text-sev-high"> (already passed)</span> : null);
    body = (
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Phase today</dt>
        <dd className={cn('font-medium', PHASE_TEXT[phase])}>{SLA_PHASE_LABEL[phase]}</dd>
        <dt className="text-muted-foreground">Start by</dt>
        <dd className="tabular-nums">{formatDate(start)}{passed(start)}</dd>
        <dt className="text-muted-foreground">Critical or High</dt>
        <dd className="tabular-nums">{formatDate(startCritical)}{passed(startCritical)}</dd>
        <dt className="text-muted-foreground">Finish by</dt>
        <dd className="tabular-nums">{formatDate(finish)}{passed(finish)}</dd>
        <dt className="text-muted-foreground">SLA due</dt>
        <dd className="tabular-nums">{formatDate(due)}{passed(due)}</dd>
      </dl>
    );
  }
  return (
    <section className="space-y-2 rounded-md bg-muted/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={SECTION_TITLE}>Example</h3>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          First Seen
          <Input type="date" className="h-7 w-36 bg-card text-xs" value={firstSeen} onChange={(e) => onFirstSeen(e.target.value)} />
        </label>
      </div>
      {body}
    </section>
  );
}
