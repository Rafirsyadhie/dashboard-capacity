import type { ActionStatus, EosCategory, MappingType, MitigationType } from '@prisma/client';

/**
 * Default configuration seeded into the database. Every value here is editable by an
 * administrator in Settings; none of them represents an official company policy.
 */

export interface ThresholdValues {
  immediateMonths: number;
  mediumTermMonths: number;
  longTermMonths: number;
  baseLeadMonths: number;
  criticalExtraLeadMonths: number;
  completionBufferDays: number;
}

export const DEFAULT_THRESHOLDS: Record<EosCategory, ThresholdValues> = {
  OS: { immediateMonths: 6, mediumTermMonths: 12, longTermMonths: 24, baseLeadMonths: 12, criticalExtraLeadMonths: 3, completionBufferDays: 30 },
  DB: { immediateMonths: 6, mediumTermMonths: 12, longTermMonths: 24, baseLeadMonths: 9, criticalExtraLeadMonths: 3, completionBufferDays: 30 },
  // Hardware refreshes involve procurement, so the windows are longer by default.
  HW: { immediateMonths: 9, mediumTermMonths: 18, longTermMonths: 36, baseLeadMonths: 12, criticalExtraLeadMonths: 6, completionBufferDays: 60 },
};

/**
 * Horizon of the reports the Capacity Management team receives (BUSINESS_RULES §8, Rafi 2026-11-26):
 * OS / DB / Hardware that reach EOS within 24 months, patching findings within 6 months. The dashboard
 * heatmaps show one column per month over these horizons, starting with the current month, and the
 * demo seed keeps its dates inside them.
 */
export const REPORT_HORIZON_MONTHS = { EOS: 24, PATCHING: 6 } as const;

export const SETTING_KEYS = {
  PRIORITY_CRITICAL_MIN: 'recommendation.priority.criticalMin',
  PRIORITY_HIGH_MIN: 'recommendation.priority.highMin',
  PRIORITY_MEDIUM_MIN: 'recommendation.priority.mediumMin',
  RULES_VERSION: 'recommendation.rulesVersion',
  APPROACHING_WINDOW_MONTHS: 'dashboard.approachingWindowMonths',
} as const;

export const DEFAULT_SETTINGS: { key: string; value: string; valueType: string; description: string }[] = [
  { key: SETTING_KEYS.PRIORITY_CRITICAL_MIN, value: '70', valueType: 'number', description: 'Minimum score for Critical priority' },
  { key: SETTING_KEYS.PRIORITY_HIGH_MIN, value: '45', valueType: 'number', description: 'Minimum score for High priority' },
  { key: SETTING_KEYS.PRIORITY_MEDIUM_MIN, value: '25', valueType: 'number', description: 'Minimum score for Medium priority' },
  { key: SETTING_KEYS.RULES_VERSION, value: '1', valueType: 'number', description: 'Incremented whenever recommendation rules change (audit reference)' },
  { key: SETTING_KEYS.APPROACHING_WINDOW_MONTHS, value: '12', valueType: 'number', description: 'Months ahead counted as "approaching EOS" on the dashboard' },
];

export type CriticalityLevel = 'HIGH' | 'MEDIUM' | 'LOW' | 'UNKNOWN';

export const DEFAULT_VALUE_MAPPINGS: { mappingType: MappingType; sourceValue: string; standardValue: string }[] = [
  // Summary Status values observed in the workbook
  ...(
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
    ] as [string, ActionStatus][]
  ).map(([sourceValue, standardValue]) => ({ mappingType: 'ACTION_STATUS' as MappingType, sourceValue, standardValue })),
  // Tindak Lanjut / EOS_Action values
  ...(
    [
      ['Upgrade', 'UPGRADE'],
      ['Upgrade Create New Server', 'UPGRADE'],
      ['Upgrade In Place', 'UPGRADE'],
      ['Manage', 'MANAGE'],
      ['Extend', 'MANAGE'],
      ['Terminate', 'TERMINATE'],
      ['Decommission', 'TERMINATE'],
    ] as [string, MitigationType][]
  ).map(([sourceValue, standardValue]) => ({ mappingType: 'MITIGATION_TYPE' as MappingType, sourceValue, standardValue })),
  // Critical column values
  ...(
    [
      ['Critical', 'HIGH'],
      ['Moderate', 'MEDIUM'],
      ['Non Critical', 'LOW'],
    ] as [string, CriticalityLevel][]
  ).map(([sourceValue, standardValue]) => ({ mappingType: 'CRITICALITY' as MappingType, sourceValue, standardValue })),
];

export const ACTION_STATUS_LABEL: Record<ActionStatus, string> = {
  NOT_STARTED: 'Not Started',
  IN_PROGRESS: 'In Progress',
  PENDING: 'Pending',
  ON_HOLD: 'On Hold',
  COMPLETED: 'Completed',
  UNMAPPED: 'Unmapped status',
};

export const MITIGATION_LABEL: Record<MitigationType, string> = {
  UPGRADE: 'Upgrade',
  MANAGE: 'Extend / Manage',
  TERMINATE: 'Terminate',
  UNDECIDED: 'Undecided',
};
