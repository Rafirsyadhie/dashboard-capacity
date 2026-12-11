/**
 * The five follow-up states of an EOS record. Every record is in exactly one, and each is a tab
 * of the EOS pages (Completed, On track, Requires attention, Target date missed, EOS overdue).
 * EOS overdue was added on 2026-12-11, like Patching's SLA overdue; it comes first, so the Target date
 * missed state leaves those records out (its tab still lists them).
 */
export const PROGRESS_STATES = [
  { key: 'completed', label: 'Completed', color: '#2e7d4f', short: 'Follow-up marked as completed', description: 'Follow-up recorded as done.' },
  { key: 'onTrack', label: 'On track', color: '#3f6fb5', short: 'Not completed, target date not overdue yet', description: 'In progress, pending, on hold or not started, and the target completion date is not overdue yet.' },
  { key: 'attention', label: 'Requires attention', color: '#c7860a', short: 'No decision or target date yet', description: 'No decision, no target completion date, or an unmapped status.' },
  { key: 'overdue', label: 'Target date missed', color: '#c23a2b', short: 'Target date overdue, not completed', description: 'Target completion date overdue and not completed (derived from the date, never stored).' },
  { key: 'eosOverdue', label: 'EOS overdue', color: '#9f1239', short: 'EOS date overdue, not completed', description: 'EOS date overdue and the follow-up is not completed (derived from the date, never stored).' },
];
