/**
 * The four follow-up states of an EOS record. Every record is in exactly one, and each is a tab
 * of the EOS pages (Completed, On track, Requires attention, Overdue).
 */
export const PROGRESS_STATES = [
  { key: 'completed', label: 'Completed', color: '#2e7d4f', short: 'Follow-up marked as completed', description: 'Follow-up recorded as done.' },
  { key: 'onTrack', label: 'On track', color: '#3f6fb5', short: 'Not completed, Timeline not overdue yet', description: 'In progress, pending, on hold or not started, and the Timeline is not overdue yet.' },
  { key: 'attention', label: 'Requires attention', color: '#c7860a', short: 'No decision or Timeline yet', description: 'No decision, no Timeline, or an unmapped status.' },
  { key: 'overdue', label: 'Overdue', color: '#c23a2b', short: 'Timeline overdue, not completed', description: 'Timeline overdue and not completed (derived from the date, never stored).' },
];
