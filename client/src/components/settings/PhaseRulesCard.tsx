import { RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Panel } from '@/components/common/states';
import { PhaseLabel } from '@/components/common/badges';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CATEGORY_LABEL, formatDate, type Category, type Phase } from '@/lib/format';
import { cn } from '@/lib/utils';

export type Threshold = {
  immediateMonths: number;
  mediumTermMonths: number;
  longTermMonths: number;
  baseLeadMonths: number;
  criticalExtraLeadMonths: number;
  completionBufferDays: number;
};

// Same month length and rules as the server engine (classifyPhase / computeRecommendation).
const AVG_DAYS_PER_MONTH = 30.4375;
const DAY = 86_400_000;

function addMonthsUtc(d: Date, months: number): Date {
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(d.getUTCDate(), lastDay)));
}
const iso = (d: Date) => d.toISOString().slice(0, 10);
export const todayIso = () => {
  const n = new Date();
  return iso(new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())));
};

function classify(daysToEos: number, t: Threshold): Phase {
  if (daysToEos < 0) return 'REACHED';
  const m = daysToEos / AVG_DAYS_PER_MONTH;
  if (m <= t.immediateMonths) return 'IMMEDIATE';
  if (m <= t.mediumTermMonths) return 'MEDIUM_TERM';
  if (m <= t.longTermMonths) return 'LONG_TERM';
  return 'MONITOR';
}

export function thresholdErrors(t: Threshold): string | null {
  const vals = Object.values(t);
  if (vals.some((v) => !Number.isInteger(v) || v < 0)) return 'Use whole numbers of 0 or more.';
  if (t.immediateMonths < 1) return 'The immediate window must be at least 1 month.';
  if (!(t.immediateMonths < t.mediumTermMonths && t.mediumTermMonths < t.longTermMonths)) return 'Each window must be longer than the one before it: immediate < medium-term < long-term.';
  return null;
}

type Band = { key: Phase; label: string; from: number; to: number; className: string };

/** Months shown after the EOS date; the band keeps the minimum width anyway. */
const REACHED_SPAN = 2;

/**
 * Visual positions on the bar. Bands keep a minimum width so a short window stays
 * readable; months inside a band are placed linearly. 0 = left edge (far from EOS),
 * 100 = the right end of "EOS reached", the short band after the EOS date (added 2026-11-27,
 * like "SLA passed" on the Patching card).
 */
function layout(t: Threshold) {
  const imm = Math.max(t.immediateMonths, 0);
  const med = Math.max(t.mediumTermMonths, imm);
  const long = Math.max(t.longTermMonths, med);
  const monitorSpan = Math.max(long * 0.25, 3);
  const bands: Band[] = [
    { key: 'MONITOR', label: 'Monitor', from: long + monitorSpan, to: long, className: 'bg-muted text-muted-foreground' },
    { key: 'LONG_TERM', label: 'Long-term', from: long, to: med, className: 'bg-sev-low-soft text-sev-low' },
    { key: 'MEDIUM_TERM', label: 'Medium-term', from: med, to: imm, className: 'bg-sev-medium-soft text-sev-medium' },
    { key: 'IMMEDIATE', label: 'Immediate', from: imm, to: 0, className: 'bg-sev-high-soft text-sev-high' },
    // Months after EOS are negative. No setting: the EOS date itself is the boundary.
    { key: 'REACHED', label: 'EOS reached', from: 0, to: -REACHED_SPAN, className: 'bg-sev-critical-soft text-sev-critical' },
  ];
  const raw = bands.map((b) => b.from - b.to);
  const sum = raw.reduce((a, b) => a + b, 0) || 1;
  // Minimum width per band; "EOS reached" needs a little more for its label.
  let widths = raw.map((r, i) => Math.max((r / sum) * 100, bands[i].key === 'REACHED' ? 15 : 11));
  const total = widths.reduce((a, b) => a + b, 0);
  widths = widths.map((w) => (w / total) * 100);
  let left = 0;
  const placed = bands.map((b, i) => {
    const p = { ...b, left, width: widths[i] };
    left += widths[i];
    return p;
  });
  /** Bar position (0–100) of a point `months` before EOS. */
  const pos = (months: number) => {
    if (months >= placed[0].from) return 0;
    for (const b of placed) {
      if (months <= b.from && months >= b.to) {
        const span = b.from - b.to || 1;
        return b.left + ((b.from - months) / span) * b.width;
      }
    }
    return 100;
  };
  return { bands: placed, pos };
}

export function NumField({ value, onChange, label, defaultValue, invalid, disabled }: {
  value: number;
  onChange: (v: string) => void;
  label: string;
  defaultValue: number;
  invalid?: boolean;
  disabled?: boolean;
}) {
  return (
    <Input
      type="number"
      min={0}
      inputMode="numeric"
      className={cn('inline-block h-8 w-16 px-2 text-center tabular-nums', value !== defaultValue && 'border-primary/60')}
      value={Number.isNaN(value) ? '' : value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      aria-invalid={invalid || undefined}
      disabled={disabled}
    />
  );
}

/** "(default 12)" after the sentence when the value differs from the default. */
export function DefaultHint({ value, defaultValue }: { value: number; defaultValue: number }) {
  if (value === defaultValue) return null;
  return <span className="ml-1.5 text-[11px] whitespace-nowrap text-muted-foreground">(default {defaultValue})</span>;
}

const SECTION_TITLE = 'text-xs font-semibold tracking-wide text-muted-foreground uppercase';

export function PhaseRulesCard({ category, value, defaults, points, exampleEos, onChange, onReset, disabled }: {
  category: Category;
  value: Threshold;
  defaults: Threshold;
  points: Record<string, number>;
  exampleEos: string;
  onChange: (key: keyof Threshold, v: string) => void;
  onReset: () => void;
  disabled?: boolean;
}) {
  const t = value;
  const error = thresholdErrors(t);
  const orderBad = !!error && !(t.immediateMonths < t.mediumTermMonths && t.mediumTermMonths < t.longTermMonths);
  const { bands, pos } = layout(t);
  const isDefault = (Object.keys(defaults) as (keyof Threshold)[]).every((k) => defaults[k] === t[k]);
  const highLead = t.baseLeadMonths + t.criticalExtraLeadMonths;
  const field = (key: keyof Threshold, label: string, invalid = false) => (
    <NumField value={t[key]} defaultValue={defaults[key]} onChange={(v) => onChange(key, v)} label={`${label} for ${CATEGORY_LABEL[category]}`} invalid={invalid} disabled={disabled} />
  );
  const hint = (key: keyof Threshold) => <DefaultHint value={t[key]} defaultValue={defaults[key]} />;

  const markers = [
    { at: highLead, label: `Start, High criticality: ${highLead} months before EOS`, className: 'border-t-sev-critical' },
    { at: t.baseLeadMonths, label: `Start: ${t.baseLeadMonths} months before EOS`, className: 'border-t-foreground' },
    { at: t.completionBufferDays / AVG_DAYS_PER_MONTH, label: `Finish: ${t.completionBufferDays} days before EOS`, className: 'border-t-blue-600' },
  ];

  // Worked example for the chosen EOS date.
  let example: ReactNode = null;
  const eos = exampleEos ? new Date(`${exampleEos}T00:00:00Z`) : null;
  if (eos && !Number.isNaN(eos.getTime()) && !error) {
    const today = new Date(`${todayIso()}T00:00:00Z`);
    const days = Math.round((eos.getTime() - today.getTime()) / DAY);
    const phase = classify(days, t);
    const start = iso(addMonthsUtc(eos, -t.baseLeadMonths));
    const startHigh = iso(addMonthsUtc(eos, -highLead));
    const finish = iso(new Date(eos.getTime() - t.completionBufferDays * DAY));
    const passed = (d: string) => (d < todayIso() ? <span className="text-sev-high"> (overdue)</span> : null);
    example = (
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Phase today</dt>
        <dd><PhaseLabel phase={phase} className="text-sm" /></dd>
        <dt className="text-muted-foreground">Start action by</dt>
        <dd className="tabular-nums">{formatDate(start)}{passed(start)}</dd>
        <dt className="text-muted-foreground">High criticality</dt>
        <dd className="tabular-nums">{formatDate(startHigh)}{passed(startHigh)}</dd>
        <dt className="text-muted-foreground">Finish by</dt>
        <dd className="tabular-nums">{formatDate(finish)}{passed(finish)}</dd>
      </dl>
    );
  }

  return (
    <Panel
      title={CATEGORY_LABEL[category]}
      actions={
        <Button variant="ghost" size="sm" onClick={onReset} disabled={disabled || isDefault}>
          <RotateCcw /> Reset to defaults
        </Button>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        {/* ① Phases */}
        <section className="min-w-0 space-y-3">
          <div>
            <h3 className={SECTION_TITLE}>EOS phases</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">Sets each record’s phase — the largest part of its priority score.</p>
          </div>

          <div className="pt-3" aria-hidden>
            <div className="relative">
              {markers.map((m) => (
                <span
                  key={m.label}
                  title={m.label}
                  className={cn('absolute -top-2.5 size-0 -translate-x-1/2 border-x-[5px] border-t-[7px] border-x-transparent', m.className)}
                  style={{ left: `${pos(m.at)}%` }}
                />
              ))}
              <div className={cn('flex h-9 overflow-hidden rounded-md border text-xs font-medium', orderBad && 'border-destructive')}>
                {bands.map((b) => (
                  <div key={b.key} title={b.label} className={cn('flex items-center justify-center truncate border-r px-1 last:border-r-0', b.className)} style={{ width: `${b.width}%` }}>
                    <span className="truncate">{b.label}</span>
                  </div>
                ))}
              </div>
              <div className="relative mt-1 h-4 text-[11px] text-muted-foreground tabular-nums">
                {bands.slice(1).map((b) => (
                  <span key={b.key} className={cn('absolute -translate-x-1/2 whitespace-nowrap', b.key === 'REACHED' && 'font-medium text-foreground')} style={{ left: `${b.left}%` }}>
                    {b.key === 'REACHED' ? 'EOS' : `${b.from} mo`}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <ul className="divide-y rounded-md border text-sm">
            <PhaseRow dot="bg-sev-critical" name="EOS reached" points={points.REACHED}>
              EOS date already passed
            </PhaseRow>
            <PhaseRow dot="bg-sev-high" name="Immediate" points={points.IMMEDIATE}>
              EOS within {field('immediateMonths', 'Immediate window', orderBad)} months{hint('immediateMonths')}
            </PhaseRow>
            <PhaseRow dot="bg-sev-medium" name="Medium-term" points={points.MEDIUM_TERM}>
              more than {t.immediateMonths}, up to {field('mediumTermMonths', 'Medium-term window', orderBad)} months{hint('mediumTermMonths')}
            </PhaseRow>
            <PhaseRow dot="bg-sev-low" name="Long-term" points={points.LONG_TERM}>
              more than {t.mediumTermMonths}, up to {field('longTermMonths', 'Long-term window', orderBad)} months{hint('longTermMonths')}
            </PhaseRow>
            <PhaseRow dot="bg-muted-foreground/50" name="Monitor" points={points.MONITOR}>
              more than {t.longTermMonths} months before EOS
            </PhaseRow>
          </ul>
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
        </section>

        {/* ② Action timing + ③ example */}
        <div className="min-w-0 space-y-6">
          <section className="space-y-3">
            <h3 className={SECTION_TITLE}>Action timing</h3>
            <ul className="space-y-3 text-sm">
              <li className="flex gap-2">
                <Marker className="border-t-foreground" />
                <div className="leading-8">Start action {field('baseLeadMonths', 'Start lead time')} months before EOS{hint('baseLeadMonths')}</div>
              </li>
              <li className="flex gap-2">
                <Marker className="border-t-sev-critical" />
                <div className="leading-8">
                  {field('criticalExtraLeadMonths', 'Extra lead time if critical')} months earlier when criticality is High{hint('criticalExtraLeadMonths')}
                  <span className="block text-xs leading-5 text-muted-foreground">= {highLead} months before EOS</span>
                </div>
              </li>
              <li className="flex gap-2">
                <Marker className="border-t-blue-600" />
                <div className="leading-8">Finish {field('completionBufferDays', 'Completion buffer')} days before EOS{hint('completionBufferDays')}</div>
              </li>
            </ul>
          </section>

          <section className="space-y-2 rounded-md bg-muted/50 p-3">
            <h3 className={SECTION_TITLE}>Example · EOS {exampleEos ? formatDate(exampleEos) : '—'}</h3>
            {example ?? <p className="text-xs text-muted-foreground">{error ? 'Fix the windows to see the example.' : 'Pick an example EOS date above.'}</p>}
          </section>
        </div>
      </div>
    </Panel>
  );
}

function PhaseRow({ dot, name, points, children }: { dot: string; name: string; points: number | undefined; children: ReactNode }) {
  return (
    <li className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5">
      <span className="flex w-28 shrink-0 items-center gap-2 font-medium">
        <span className={cn('size-2 rounded-full', dot)} />
        {name}
      </span>
      <span className="min-w-0 flex-1 text-muted-foreground [&_input]:text-foreground">{children}</span>
      {points !== undefined && <span className="text-xs text-muted-foreground tabular-nums">+{points} pts</span>}
    </li>
  );
}

function Marker({ className }: { className: string }) {
  return <span aria-hidden className={cn('mt-3 size-0 shrink-0 border-x-[5px] border-t-[7px] border-x-transparent', className)} />;
}
