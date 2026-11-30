import type { ActionStatus, Category, DisplayStatus, Mitigation, Phase, Priority } from './format';

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface RecordRow {
  id: number;
  category: Category;
  assetId: number;
  assetName: string | null;
  ipAddress: string | null;
  ipAddressNormalized: string | null;
  application: string | null;
  criticality: string | null;
  supportGroup: string | null;
  pic: string | null;
  serverLocation: string | null;
  environment: string | null;
  systemEnvironment: string | null;
  hardwareVendor: string | null;
  hardwareModel: string | null;
  serialNumber: string | null;
  networkType: string | null;
  eosDate: string | null;
  eosYear: number | null;
  eosQuarter: number | null;
  tahunEos: string | null;
  kategoriNotaTahun: string | null;
  eosNearStatus: string | null;
  daysToEos: number | null;
  osNormalized: string | null;
  /** OS and its version, shown as separate columns (decided 2026-11-25). */
  osName: string | null;
  osVersion: string | null;
  eosAction: string | null;
  dbName: string | null;
  dbTechnology: string | null;
  dbVersion: string | null;
  actionId: number | null;
  mitigationType: Mitigation | null;
  tindakLanjutRaw: string | null;
  targetDate: string | null;
  actionStatus: ActionStatus | null;
  sourceStatus: string | null;
  escalationTrigger: string | null;
  progressPercent: number | null;
  remark: string | null;
  displayStatus: DisplayStatus;
  priority: Priority | null;
  score: number | null;
  phase: Phase | null;
  /** Recommendation fields: sent only with recommendations.view (not to viewers, 2026-11-30). */
  recommendedAction?: Mitigation | null;
  nextStep?: string | null;
  suggestedStartDate?: string | null;
  recommendedTargetDate?: string | null;
  reasons?: string[];
  isOverdue: boolean;
  hasActionPlan: boolean;
  updatedAt: string | null;
  /** Values in the workbook layout, keyed by field (see GET /records/layout). */
  sheet: Record<string, string | null>;
  /** Dated snapshot values keyed by their workbook header. */
  snapshots: Record<string, string | null>;
}

export type SheetFormat = 'text' | 'longtext' | 'date' | 'date-short' | 'datetime';

/** One column of a workbook sheet, as returned by GET /records/layout. */
export interface SheetColumnDef {
  id: string;
  header: string;
  field: string;
  format: SheetFormat;
  sortKey?: string;
}

export interface FilterOption {
  value: string;
  label: string;
  count: number;
}

export type FilterOptions = Record<string, FilterOption[]>;

export interface ActionItem {
  id: number;
  eosRecordId: number;
  isPrimary: boolean;
  title: string | null;
  mitigationType: Mitigation;
  tindakLanjutRaw: string | null;
  targetDate: string | null;
  targetDateRaw: string | null;
  status: ActionStatus;
  statusOrigin: 'IMPORT' | 'MANUAL' | 'SEED';
  sourceStatus: string | null;
  progressPercent: number;
  responsiblePic: string | null;
  responsibleTeam: string | null;
  remark: string | null;
  escalationTrigger: string | null;
  waktuPelaporanTindakLanjut: string | null;
  completedAt: string | null;
  updatedAt: string;
  updatedByName: string | null;
  historyCount: number;
}

export interface HistoryEntry {
  id: number;
  changeSetId: string;
  changeType: string;
  fieldName: string | null;
  /** Sheet header of a record field, on "RECORD_EDITED" entries (Edit record, added 2026-11-30). */
  fieldLabel: string | null;
  oldValue: string | null;
  newValue: string | null;
  note: string | null;
  importBatchId: number | null;
  changedAt: string;
  changedBy: string;
  /** Null on "RECORD_EDITED" entries, which change the record rather than a follow-up action. */
  actionId: number | null;
  actionTitle: string | null;
  /** The action was deleted (2026-11-30); its history stays. */
  actionDeleted: boolean;
}

export interface RecommendationView {
  priority: Priority;
  score: number;
  phase: Phase;
  recommendedAction: Mitigation;
  daysToEos: number | null;
  isOverdue: boolean;
  hasActionPlan: boolean;
  criticalityLevel: 'HIGH' | 'MEDIUM' | 'LOW' | 'UNKNOWN';
  /** The advice below is sent only with recommendations.view (not to viewers, 2026-11-30). */
  nextStep?: string;
  suggestedStartDate?: string | null;
  recommendedTargetDate?: string | null;
  reasons?: string[];
  rulesVersion?: number;
  computedAt?: string | null;
}

export interface RiskView {
  general: string[];
  mitigationNote: string | null;
  facts: { severity: 'high' | 'medium' | 'low' | 'info'; text: string }[];
  disclaimer: string;
}

export interface FieldMeta {
  key: string;
  label: string;
  sourceHeader: string;
  group: string;
  type: string;
  store: string;
  description: string | null;
}

export interface RecordDetail {
  id: number;
  category: Category;
  asset: { id: number; assetName: string | null; ipAddress: string | null; ipAddressNormalized: string | null };
  application: { id: number; name: string } | null;
  record: Record<string, string | number | null>;
  os: Record<string, string | null> | null;
  db: { dbName: string | null; dbTechnology: string | null; dbVersion: string | null } | null;
  actions: ActionItem[];
  displayStatus: DisplayStatus | null;
  /** EOS Hardware: the model reference entry that sets the EOS date, if the model has one. */
  hwModelRef: { id: number; vendor: string | null; model: string; eosDate: string | null } | null;
  recommendation: RecommendationView;
  risk: RiskView;
  snapshots: { id: number; snapshotDate: string; sourceColumn: string; statusValue: string | null }[];
  sourceValues: { id: number; columnIndex: number; sourceColumn: string; rawValue: string | null }[];
  /** priority and status: as they were when the note was written (null on notes older than 2026-11-27). */
  notes: { id: number; body: string; createdAt: string; author: string; priority: Priority | null; status: DisplayStatus | 'UNMAPPED' | null }[];
  history: HistoryEntry[];
  related: { id: number; category: Category; relation: 'same-asset' | 'same-ip'; label: string | null; assetName: string | null; ip: string | null; eosDate: string | null; priority: Priority | null }[];
  provenance: {
    origin: 'IMPORT' | 'MANUAL' | 'SEED';
    sourceSheet: string | null;
    sourceRowNumber: number | null;
    importBatch: { id: number; fileName: string; createdAt: string } | null;
    lastImportBatch: { id: number; fileName: string; createdAt: string } | null;
    createdAt: string;
    updatedAt: string;
    createdBy: string | null;
    updatedBy: string | null;
  };
  fields: FieldMeta[];
}
