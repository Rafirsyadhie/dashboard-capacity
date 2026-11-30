/**
 * The four follow-up states of an EOS record. Every record is in exactly one, and each is a tab
 * of the EOS pages (Completed, On track, Requires attention, Timeline missed).
 */
export const PROGRESS_STATES = [
  { key: 'completed', label: 'Completed', color: '#2e7d4f', short: 'Follow-up marked as completed', description: 'Follow-up recorded as done.' },
  { key: 'onTrack', label: 'On track', color: '#3f6fb5', short: 'Not completed, Timeline not passed', description: 'In progress, pending, on hold or not started, and the Timeline has not passed.' },
  { key: 'attention', label: 'Requires attention', color: '#c7860a', short: 'No decision or Timeline yet', description: 'No decision, no Timeline, or an unmapped status.' },
  { key: 'overdue', label: 'Timeline missed', color: '#c23a2b', short: 'Timeline passed, not completed', description: 'Timeline passed and not completed (derived from the date, never stored).' },
] as const;
