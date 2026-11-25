/**
 * The four follow-up states of an EOS record. Every record is in exactly one, and each is a tab
 * of the EOS pages (Completed, On track, Requires attention, Overdue).
 */
export const PROGRESS_STATES = [
  { key: 'completed', label: 'Completed', color: '#2e7d4f', short: 'Follow-up done', description: 'Follow-up recorded as done.' },
  { key: 'onTrack', label: 'On track', color: '#3f6fb5', short: 'Target date not passed', description: 'In progress, pending, on hold or not started, and the target date has not passed.' },
  { key: 'attention', label: 'Requires attention', color: '#c7860a', short: 'No decision or no date', description: 'No decision, no target date, or an unmapped status.' },
  { key: 'overdue', label: 'Overdue', color: '#c23a2b', short: 'Target date passed', description: 'Target date passed and not completed (derived from the date, never stored).' },
] as const;
