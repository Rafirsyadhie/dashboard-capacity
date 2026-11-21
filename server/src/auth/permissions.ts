export const PERMISSIONS = {
  DASHBOARD_VIEW: 'dashboard.view',
  RECORDS_VIEW: 'records.view',
  RECORDS_EDIT: 'records.edit',
  ACTIONS_EDIT: 'actions.edit',
  IMPORT_RUN: 'import.run',
  IMPORT_VIEW: 'import.view',
  REPORTS_EXPORT: 'reports.export',
  AUDIT_VIEW: 'audit.view',
  USERS_MANAGE: 'users.manage',
  SETTINGS_MANAGE: 'settings.manage',
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const PERMISSION_DESCRIPTIONS: Record<PermissionCode, string> = {
  'dashboard.view': 'View the executive dashboard',
  'records.view': 'View EOS OS, DB and Hardware records, recommendations, risks and follow-up progress',
  'records.edit': 'Create and edit EOS records and notes',
  'actions.edit': 'Create and update follow-up actions, statuses, target dates and remarks',
  'import.run': 'Upload and import Excel/CSV data',
  'import.view': 'View import history and validation results',
  'reports.export': 'Generate and download reports and filtered exports',
  'audit.view': 'View the audit trail',
  'users.manage': 'Create users and change roles or access',
  'settings.manage': 'Change recommendation thresholds, value mappings and column mappings',
};

export const ROLE_CODES = {
  ADMIN: 'ADMIN',
  CAPACITY: 'CAPACITY',
  VIEWER: 'VIEWER',
} as const;

export type RoleCode = (typeof ROLE_CODES)[keyof typeof ROLE_CODES];

const ALL = Object.values(PERMISSIONS);

export const ROLE_DEFINITIONS: Record<RoleCode, { name: string; description: string; permissions: PermissionCode[] }> = {
  ADMIN: {
    name: 'Administrator',
    description: 'Capacity Management administrator: full access including users and settings',
    permissions: ALL,
  },
  CAPACITY: {
    name: 'Capacity Management',
    description: 'Full operational access: import, edit records, follow-up, reports, audit',
    permissions: ALL.filter((p) => p !== PERMISSIONS.USERS_MANAGE && p !== PERMISSIONS.SETTINGS_MANAGE),
  },
  VIEWER: {
    name: 'Viewer',
    description: 'Read-only access for other internal teams',
    permissions: [PERMISSIONS.DASHBOARD_VIEW, PERMISSIONS.RECORDS_VIEW, PERMISSIONS.REPORTS_EXPORT],
  },
};

/**
 * Permissions an administrator may toggle for the Viewer role. Everything else is
 * fixed so a viewer can never receive write access through configuration.
 */
export const VIEWER_CONFIGURABLE: PermissionCode[] = [PERMISSIONS.REPORTS_EXPORT];
