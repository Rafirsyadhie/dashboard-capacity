export const PERMISSIONS = {
  DASHBOARD_VIEW: 'dashboard.view',
  RECORDS_VIEW: 'records.view',
  /** Patching is viewed with its own permission since the Viewer role was split (2026-11-27). */
  PATCHING_VIEW: 'patching.view',
  /** The Recommendations page and the recommendation on a record or finding; not for viewers (2026-11-30). */
  RECOMMENDATIONS_VIEW: 'recommendations.view',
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
  'dashboard.view': 'View the EOS dashboard',
  'records.view': 'View EOS OS, DB and Hardware records, the inventory, risks and follow-up progress',
  'patching.view': 'View Patching findings and the Patching dashboard',
  'recommendations.view': 'View the Recommendations page and the recommended mitigation on EOS records and Patching findings',
  'records.edit': 'Create and edit EOS records and notes',
  'actions.edit': 'Create and update follow-up actions, statuses, Timelines and remarks',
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
  /** "Viewer · EOS": EOS (OS, DB, Hardware) and the inventory. Kept the code of the old single Viewer role. */
  VIEWER: 'VIEWER',
  /** "Viewer · Patching": Patching only (added 2026-11-27). */
  VIEWER_PATCHING: 'VIEWER_PATCHING',
  /** "Viewer · EOS & Patching": both read-only areas (added 2026-11-30). */
  VIEWER_ALL: 'VIEWER_ALL',
} as const;

export type RoleCode = (typeof ROLE_CODES)[keyof typeof ROLE_CODES];

const ALL = Object.values(PERMISSIONS);

export const ROLE_DEFINITIONS: Record<RoleCode, { name: string; description: string; permissions: PermissionCode[] }> = {
  ADMIN: {
    name: 'Administrator',
    description: 'Full access including users and settings',
    permissions: ALL,
  },
  CAPACITY: {
    name: 'Capacity Management',
    description: 'Full operational access: import, edit records, follow-up, reports, audit',
    permissions: ALL.filter((p) => p !== PERMISSIONS.USERS_MANAGE && p !== PERMISSIONS.SETTINGS_MANAGE),
  },
  VIEWER: {
    name: 'Viewer · EOS',
    description: 'Read-only: EOS Operating System, DB and Hardware, the inventory and the EOS dashboard',
    permissions: [PERMISSIONS.DASHBOARD_VIEW, PERMISSIONS.RECORDS_VIEW, PERMISSIONS.REPORTS_EXPORT],
  },
  VIEWER_PATCHING: {
    name: 'Viewer · Patching',
    description: 'Read-only: Patching findings and the Patching dashboard',
    permissions: [PERMISSIONS.PATCHING_VIEW, PERMISSIONS.REPORTS_EXPORT],
  },
  VIEWER_ALL: {
    name: 'Viewer · EOS & Patching',
    description: 'Read-only: everything Viewer · EOS and Viewer · Patching can see',
    permissions: [PERMISSIONS.DASHBOARD_VIEW, PERMISSIONS.RECORDS_VIEW, PERMISSIONS.PATCHING_VIEW, PERMISSIONS.REPORTS_EXPORT],
  },
};

/**
 * The read-only roles: the Viewer role was split into EOS and Patching on 2026-11-27,
 * and a viewer for both was added on 2026-11-30. User Management shows them as one
 * "Viewer" role with an access choice.
 */
export const VIEWER_ROLES: RoleCode[] = [ROLE_CODES.VIEWER, ROLE_CODES.VIEWER_PATCHING, ROLE_CODES.VIEWER_ALL];

/**
 * Permissions an administrator may toggle for each viewer role. Everything else is
 * fixed so a viewer can never receive write access through configuration.
 */
export const VIEWER_CONFIGURABLE: PermissionCode[] = [PERMISSIONS.REPORTS_EXPORT];
