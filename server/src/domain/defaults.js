/**
 * Default configuration seeded into the database. Every value here is editable by an
 * administrator in Settings; none of them represents an official company policy.
 */

/** One set of defaults for every category (decided 2026-11-27); each category can still be changed in Settings. */
const SAME_FOR_ALL = { immediateMonths: 6, mediumTermMonths: 12, longTermMonths: 24, baseLeadMonths: 12, criticalExtraLeadMonths: 3, completionBufferDays: 30 };

export const DEFAULT_THRESHOLDS = {
  OS: { ...SAME_FOR_ALL },
  DB: { ...SAME_FOR_ALL },
  HW: { ...SAME_FOR_ALL },
};

/**
 * Horizon of the reports the Capacity Management team receives (BUSINESS_RULES §8, Rafi 2026-11-26):
 * OS / DB / Hardware that reach EOS within 24 months, patching findings within 6 months. The dashboard
 * heatmaps show one column per month over these horizons, starting with the current month, and the
 * demo seed keeps its dates inside them.
 */
export const REPORT_HORIZON_MONTHS = { EOS: 24, PATCHING: 6 };

export const SETTING_KEYS = {
  PRIORITY_CRITICAL_MIN: 'recommendation.priority.criticalMin',
  PRIORITY_HIGH_MIN: 'recommendation.priority.highMin',
  PRIORITY_MEDIUM_MIN: 'recommendation.priority.mediumMin',
  RULES_VERSION: 'recommendation.rulesVersion',
  /** JSON of the score points (ScorePoints); missing keys fall back to DEFAULT_POINTS. */
  SCORE_POINTS: 'recommendation.points',
  APPROACHING_WINDOW_MONTHS: 'dashboard.approachingWindowMonths',
};

export const DEFAULT_SETTINGS = [
  { key: SETTING_KEYS.PRIORITY_CRITICAL_MIN, value: '70', valueType: 'number', description: 'Minimum score for Critical priority' },
  { key: SETTING_KEYS.PRIORITY_HIGH_MIN, value: '45', valueType: 'number', description: 'Minimum score for High priority' },
  { key: SETTING_KEYS.PRIORITY_MEDIUM_MIN, value: '25', valueType: 'number', description: 'Minimum score for Medium priority' },
  { key: SETTING_KEYS.RULES_VERSION, value: '1', valueType: 'number', description: 'Incremented whenever recommendation rules change (audit reference)' },
  { key: SETTING_KEYS.APPROACHING_WINDOW_MONTHS, value: '12', valueType: 'number', description: 'Months ahead counted as "approaching EOS" on the dashboard' },
];

/** Starting value mappings. Since 2026-12-09 only CRITICALITY is a value mapping; the Summary Status and
 * Tindak Lanjut wording below seeds the dropdown lists' "also read as" words (domain/dropdowns.js). */
export const DEFAULT_VALUE_MAPPINGS = [
  // Summary Status values observed in the workbook
  ...
    [
      ['1. In Progress', 'IN_PROGRESS'],
      ['In Progress', 'IN_PROGRESS'],
      ['In Progress Completion', 'IN_PROGRESS'],
      ['2. Done', 'COMPLETED'],
      ['Done', 'COMPLETED'],
      ['Done Terminate', 'COMPLETED'],
      ['Completed', 'COMPLETED'],
      ['3. Pending', 'PENDING'],
      ['Pending', 'PENDING'],
      ['4. On Hold', 'ON_HOLD'],
      ['On Hold', 'ON_HOLD'],
      ['Not Started', 'NOT_STARTED'],
    ].map(([sourceValue, standardValue]) => ({ mappingType: 'ACTION_STATUS', sourceValue, standardValue })),
  // Tindak Lanjut / EOS Action values
  ...
    [
      ['Upgrade', 'UPGRADE'],
      ['Upgrade Create New Server', 'UPGRADE'],
      ['Upgrade In Place', 'UPGRADE'],
      ['Manage', 'MANAGE'],
      ['Extend', 'MANAGE'],
      ['Terminate', 'TERMINATE'],
      ['Decommission', 'TERMINATE'],
    ].map(([sourceValue, standardValue]) => ({ mappingType: 'MITIGATION_TYPE', sourceValue, standardValue })),
  // Critical column values
  ...
    [
      ['Critical', 'HIGH'],
      ['Moderate', 'MEDIUM'],
      ['Non Critical', 'LOW'],
    ].map(([sourceValue, standardValue]) => ({ mappingType: 'CRITICALITY', sourceValue, standardValue })),
];

export const ACTION_STATUS_LABEL = {
  NOT_STARTED: 'Not Started',
  IN_PROGRESS: 'In Progress',
  PENDING: 'Pending',
  ON_HOLD: 'On Hold',
  COMPLETED: 'Completed',
  UNMAPPED: 'Unmapped status',
};

export const MITIGATION_LABEL = {
  UPGRADE: 'Upgrade',
  MANAGE: 'Extend / Manage',
  TERMINATE: 'Terminate',
  UNDECIDED: 'Undecided',
};
