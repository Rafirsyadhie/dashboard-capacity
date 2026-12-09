import { RotateCcw } from 'lucide-react';
import { Panel } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { DefaultHint, NumField } from './PhaseRulesCard';

const GROUPS = [
  {
    title: 'EOS phase',
    rows: [
      { path: 'phase.REACHED', label: 'EOS date already overdue' },
      { path: 'phase.IMMEDIATE', label: 'Inside the immediate window' },
      { path: 'phase.MEDIUM_TERM', label: 'Inside the medium-term window' },
      { path: 'phase.LONG_TERM', label: 'Inside the long-term window' },
      { path: 'phase.MONITOR', label: 'Beyond the long-term window (monitor)' },
      { path: 'phase.NO_DATE', label: 'EOS date missing' },
    ],
  },
  {
    title: 'Criticality',
    rows: [
      { path: 'criticality.HIGH', label: 'High' },
      { path: 'criticality.MEDIUM', label: 'Medium' },
      { path: 'criticality.LOW', label: 'Low' },
      { path: 'criticality.UNKNOWN', label: 'Not recorded or not mapped' },
      { path: 'production', label: 'Production system environment', note: 'Environment contains “prod”' },
    ],
  },
  {
    title: 'Follow-up',
    rows: [
      { path: 'noDecisionNear', label: 'No mitigation decision, EOS near', note: 'EOS overdue, immediate, medium-term or no date' },
      { path: 'noDecisionFar', label: 'No mitigation decision, EOS far', note: 'Long-term or monitor' },
      { path: 'noTargetDate', label: 'Decision recorded but no target completion date' },
      { path: 'overdue', label: 'Target completion date overdue', note: 'Target completion date overdue, follow-up not completed' },
      { path: 'targetAfterEos', label: 'Target completion date after the EOS date' },
      { path: 'startPassedNotStarted', label: 'Start overdue, work not started' },
      { path: 'unmappedStatus', label: 'Status value not mapped' },
    ],
  },
];

export function getPoint(p, path) {
  const [a, b] = path.split('.');
  const v = p [a];
  return typeof v === 'number' ? v : v[b];
}

export function setPoint(p, path, value) {
  const [a, b] = path.split('.');
  if (!b) return { ...p, [a]: value };
  return { ...p, [a]: { ...p [a], [b]: value } };
}

const ALL_PATHS = GROUPS.flatMap((g) => g.rows.map((r) => r.path));

export function pointsError(p) {
  return ALL_PATHS.some((k) => {
    const v = getPoint(p, k);
    return !Number.isInteger(v) || v < 0 || v > 100;
  })
    ? 'Points must be whole numbers from 0 to 100.'
    : null;
}

export function ScorePointsCard({ value, defaults, onChange, onReset, disabled }) {
  const isDefault = ALL_PATHS.every((k) => getPoint(value, k) === getPoint(defaults, k));
  const error = pointsError(value);
  return (
    <Panel
      title="Score points"
      description="Points added to a record’s priority score when the condition applies. The total is capped at 0–100, then the cut-offs below set the priority."
      actions={
        <Button variant="ghost" size="sm" onClick={onReset} disabled={disabled || isDefault}>
          <RotateCcw /> Reset to defaults
        </Button>
      }
    >
      <div className="grid gap-5 lg:grid-cols-3">
        {GROUPS.map((g) => (
          <section key={g.title} className="min-w-0 space-y-2">
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{g.title}</h3>
            <ul className="divide-y rounded-md border text-sm">
              {g.rows.map((r) => {
                const v = getPoint(value, r.path);
                const d = getPoint(defaults, r.path);
                const bad = !Number.isInteger(v) || v < 0 || v > 100;
                return (
                  <li key={r.path} className="flex min-h-11 items-center gap-3 px-3 py-1.5">
                    <div className="min-w-0 flex-1">
                      <div>
                        {r.label}
                        <DefaultHint value={v} defaultValue={d} />
                      </div>
                      {r.note && <div className="text-xs text-muted-foreground">{r.note}</div>}
                    </div>
                    <span className="flex shrink-0 items-center gap-1 text-muted-foreground">
                      +
                      <NumField value={v} defaultValue={d} onChange={(s) => onChange(r.path, s)} label={`Points: ${g.title}, ${r.label}`} invalid={bad} disabled={disabled} />
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {error && <p role="alert" className="mt-3 text-xs text-destructive">{error}</p>}
    </Panel>
  );
}
