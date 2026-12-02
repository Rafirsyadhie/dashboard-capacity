import { randomUUID } from 'node:crypto';
import type { ActionStatus, EosCategory, Prisma, ValueOrigin } from '@prisma/client';
import { quarterOf, toIsoDate, toIsoDateTime } from '../../lib/dates';
import type { Tx } from '../../lib/prisma';
import { FIELDS, type FieldDef, type FieldStore } from '../fields';
import { assetIdentityKey, recordKey } from '../keys';
import { mapActionStatus, mapMitigation, type ValueMaps } from '../mappings';
import { clean, normKey } from '../../lib/text';
import { joinOs, parseDb, parseOs } from '../normalize';
import { applyHwModelRef, loadHwModelRefs, type HwModelRefs } from '../hardware-models';

/**
 * A record expressed as flat field values keyed by the field catalog (domain/fields.ts).
 * Only keys present in `values` are written, so an import file that lacks a column
 * never clears data that already exists.
 */
export interface RecordInput {
  category: EosCategory;
  values: Partial<Record<string, string | Date | null>>;
  /** Original text of date fields, keyed by field key. */
  raws?: Partial<Record<string, string | null>>;
  snapshots?: { sourceColumn: string; snapshotDate: Date; statusValue: string | null }[];
  sourceValues?: { columnIndex: number; sourceColumn: string; rawValue: string | null }[];
  provenance: { origin: ValueOrigin; sourceSheet?: string | null; sourceRowNumber?: number | null; importBatchId?: number | null };
}

/**
 * OS and OS Version are separate fields (decided 2026-11-25):
 *   - OS / OS Version given (app form, files in the app's layout): used as they are; the
 *     combined OS Normalized is rebuilt from them (OS + space + version).
 *   - only OS Normalized given (the team's workbook): split automatically into OS + version,
 *     unless it equals the stored combined value, so a manual correction survives re-imports.
 * Idempotent: preparing an input twice gives the same result.
 */
export function prepareOsInput(input: RecordInput, existing?: Pick<FullRecord, 'osDetail'> | null): RecordInput {
  if (input.category !== 'OS') return input;
  const v = { ...input.values };
  const stored = existing?.osDetail ?? null;
  if ('osName' in v || 'osVersion' in v) {
    const name = 'osName' in v ? clean(v.osName as string | null) : (stored?.osName ?? null);
    const version = 'osVersion' in v ? clean(v.osVersion as string | null) : (stored?.osVersion ?? null);
    v.osNormalized = joinOs(name, version);
  } else if ('osNormalized' in v) {
    const combined = clean(v.osNormalized as string | null);
    if (stored && normKey(stored.osNormalized ?? '') === normKey(combined ?? '')) {
      delete v.osNormalized;
    } else {
      const { osName, osVersion } = parseOs(combined);
      v.osName = osName;
      v.osVersion = osVersion;
      v.osNormalized = joinOs(osName, osVersion) ?? combined;
    }
  }
  return { ...input, values: v };
}

export const FULL_RECORD_INCLUDE = {
  asset: true,
  application: true,
  osDetail: true,
  dbDetail: true,
  actions: { where: { isPrimary: true }, take: 1 },
  statusSnapshots: true,
} satisfies Prisma.EosRecordInclude;

export type FullRecord = Prisma.EosRecordGetPayload<{ include: typeof FULL_RECORD_INCLUDE }>;

function fmt(field: FieldDef, v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return field.type === 'datetime' ? toIsoDateTime(v) : toIsoDate(v);
  return String(v);
}

/** Flatten a stored record into field-key -> display string (used for diffs). */
export function flattenRecord(r: FullRecord): Record<string, string | null> {
  const action = r.actions[0];
  const out: Record<string, string | null> = {};
  for (const f of FIELDS) {
    if (!f.categories.includes(r.category)) continue;
    let v: unknown;
    switch (f.store) {
      case 'asset': v = (r.asset as Record<string, unknown>)[f.column]; break;
      case 'application': v = r.application?.name ?? null; break;
      case 'record': v = (r as unknown as Record<string, unknown>)[f.column]; break;
      case 'os': v = r.osDetail ? (r.osDetail as Record<string, unknown>)[f.column] : null; break;
      case 'db': v = r.dbDetail ? (r.dbDetail as Record<string, unknown>)[f.column] : null; break;
      case 'action': v = action ? (action as Record<string, unknown>)[f.column] : null; break;
    }
    out[f.key] = fmt(f, v);
  }
  for (const s of r.statusSnapshots) out[`snapshot:${s.sourceColumn}`] = s.statusValue;
  return out;
}

export function flattenInput(input: RecordInput): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const f of FIELDS) {
    if (f.key in input.values) out[f.key] = fmt(f, input.values[f.key]);
  }
  for (const s of input.snapshots ?? []) out[`snapshot:${s.sourceColumn}`] = s.statusValue;
  return out;
}

export interface FieldDiff {
  field: string;
  oldValue: string | null;
  newValue: string | null;
}

/** Fields whose values would change if `input` were applied to `existing`. */
export function diffRecord(existing: FullRecord, input: RecordInput): FieldDiff[] {
  const before = flattenRecord(existing);
  const after = flattenInput(input);
  const diffs: FieldDiff[] = [];
  for (const [field, newValue] of Object.entries(after)) {
    const oldValue = before[field] ?? null;
    if ((oldValue ?? '') !== (newValue ?? '')) diffs.push({ field, oldValue, newValue });
  }
  return diffs;
}

function storeData(input: RecordInput, store: FieldStore): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const f of FIELDS) {
    if (f.store !== store || !f.categories.includes(input.category) || !(f.key in input.values)) continue;
    data[f.column] = input.values[f.key] ?? null;
  }
  return data;
}

function has(input: RecordInput, key: string) {
  return key in input.values;
}

function str(input: RecordInput, key: string): string | null {
  const v = input.values[key];
  return v === null || v === undefined ? null : v instanceof Date ? toIsoDate(v) : String(v);
}

export function computeRecordKey(input: RecordInput, current?: Record<string, string | null>): string | null {
  const get = (k: string) => (has(input, k) ? str(input, k) : (current?.[k] ?? null));
  return recordKey(input.category, {
    assetName: get('assetName'),
    ipAddress: get('ipAddress'),
    ipAddressNormalized: get('ipAddressNormalized'),
    serialNumber: get('serialNumber'),
    dbName: get('dbName'),
  });
}

export class WriterCache {
  applications = new Map<string, number>();
  /** Hardware model reference, loaded once per cache (one import or one form save). */
  hwModels: HwModelRefs | null = null;
}

/** OS split + hardware model reference: everything the writer derives before diffing or writing. */
async function prepareInput(tx: Tx, rawInput: RecordInput, existing: FullRecord | null, cache: WriterCache): Promise<RecordInput> {
  const input = prepareOsInput(rawInput, existing);
  if (input.category !== 'HW') return input;
  cache.hwModels ??= await loadHwModelRefs(tx);
  return applyHwModelRef(input, existing, cache.hwModels).input;
}

async function resolveApplicationId(tx: Tx, name: string | null, cache: WriterCache): Promise<number | null> {
  if (!name) return null;
  const key = name.toLowerCase();
  const cached = cache.applications.get(key);
  if (cached) return cached;
  // Case is ignored: "core banking" is the same application as "Core Banking".
  const app =
    (await tx.application.findFirst({ where: { name: { equals: name, mode: 'insensitive' } }, select: { id: true } })) ??
    (await tx.application.create({ data: { name }, select: { id: true } }));
  cache.applications.set(key, app.id);
  return app.id;
}

async function resolveAssetId(tx: Tx, input: RecordInput): Promise<number> {
  const identity = {
    assetName: str(input, 'assetName'),
    ipAddress: str(input, 'ipAddress'),
    ipAddressNormalized: str(input, 'ipAddressNormalized'),
    serialNumber: str(input, 'serialNumber'),
  };
  const key = assetIdentityKey(identity);
  if (key) {
    const existing = await tx.infrastructureAsset.findFirst({ where: { identityKey: key }, select: { id: true } });
    if (existing) return existing.id;
  }
  const asset = await tx.infrastructureAsset.create({
    data: {
      assetName: identity.assetName,
      ipAddress: identity.ipAddress,
      ipAddressNormalized: identity.ipAddressNormalized,
      identityKey: key ?? `rec:${randomUUID()}`,
    },
  });
  return asset.id;
}

function derivedRecordData(input: RecordInput): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  if (has(input, 'eosDate')) {
    const d = input.values.eosDate instanceof Date ? input.values.eosDate : null;
    data.eosYear = d ? d.getUTCFullYear() : null;
    data.eosQuarter = d ? quarterOf(d) : null;
    data.eosDateRaw = input.raws?.eosDate ?? (d ? toIsoDate(d) : null);
  }
  return data;
}

function osData(input: RecordInput): Record<string, unknown> {
  const data = storeData(input, 'os');
  if (has(input, 'eosActionTargetDate')) data.eosActionTargetDateRaw = input.raws?.eosActionTargetDate ?? fmt(FIELDS.find((f) => f.key === 'eosActionTargetDate')!, input.values.eosActionTargetDate);
  return data;
}

function dbData(input: RecordInput): Record<string, unknown> {
  const data = storeData(input, 'db');
  if (has(input, 'dbName')) Object.assign(data, parseDb(str(input, 'dbName')));
  return data;
}

function actionData(input: RecordInput, maps: ValueMaps): Record<string, unknown> {
  const data = storeData(input, 'action');
  if (has(input, 'tindakLanjut')) data.mitigationType = mapMitigation(maps, str(input, 'tindakLanjut'));
  if (has(input, 'timeline')) data.targetDateRaw = input.raws?.timeline ?? str(input, 'timeline');
  if (has(input, 'summaryStatus')) {
    const status: ActionStatus = mapActionStatus(maps, str(input, 'summaryStatus'));
    data.status = status;
    data.statusOrigin = input.provenance.origin;
    data.completedAt = status === 'COMPLETED' ? new Date() : null;
    data.progressPercent = status === 'COMPLETED' ? 100 : status === 'NOT_STARTED' ? 0 : undefined;
  }
  return data;
}

export interface WriteContext {
  userId: number | null;
  maps: ValueMaps;
  cache: WriterCache;
}

/** Create a record with its details, primary action, snapshots and source values. */
export async function createRecord(tx: Tx, rawInput: RecordInput, ctx: WriteContext): Promise<number> {
  const input = await prepareInput(tx, rawInput, null, ctx.cache);
  const key = computeRecordKey(input);
  if (!key) throw new Error('A record needs at least one identifier (name, IP address or serial number)');
  const assetId = await resolveAssetId(tx, input);
  const applicationId = has(input, 'application') ? await resolveApplicationId(tx, str(input, 'application'), ctx.cache) : null;

  const record = await tx.eosRecord.create({
    data: {
      ...(storeData(input, 'record') as Prisma.EosRecordUncheckedCreateInput),
      ...derivedRecordData(input),
      category: input.category,
      assetId,
      recordKey: key,
      applicationId,
      origin: input.provenance.origin,
      sourceSheet: input.provenance.sourceSheet ?? null,
      sourceRowNumber: input.provenance.sourceRowNumber ?? null,
      importBatchId: input.provenance.importBatchId ?? null,
      lastImportBatchId: input.provenance.importBatchId ?? null,
      createdById: ctx.userId,
      updatedById: ctx.userId,
    },
  });

  if (input.category === 'OS') await tx.osDetail.create({ data: { ...(osData(input) as object), eosRecordId: record.id } });
  if (input.category === 'DB') await tx.databaseDetail.create({ data: { ...(dbData(input) as object), eosRecordId: record.id } });

  const action = await tx.eosAction.create({
    data: {
      ...(actionData(input, ctx.maps) as object),
      eosRecordId: record.id,
      isPrimary: true,
      title: 'EOS follow-up',
      createdById: ctx.userId,
      updatedById: ctx.userId,
    },
  });
  await tx.eosActionHistory.create({
    data: {
      actionId: action.id,
      changeSetId: randomUUID(),
      changeType: input.provenance.origin === 'IMPORT' ? 'IMPORTED' : 'CREATED',
      note: input.provenance.importBatchId ? `Created from import batch #${input.provenance.importBatchId}` : 'Record created',
      importBatchId: input.provenance.importBatchId ?? null,
      changedById: ctx.userId,
    },
  });

  if (input.snapshots?.length) {
    await tx.eosStatusSnapshot.createMany({
      data: input.snapshots.map((s) => ({ ...s, eosRecordId: record.id, importBatchId: input.provenance.importBatchId ?? null })),
    });
  }
  if (input.sourceValues?.length) {
    await tx.eosRecordSourceValue.createMany({
      data: input.sourceValues.map((s) => ({ ...s, eosRecordId: record.id, importBatchId: input.provenance.importBatchId ?? null })),
    });
  }
  return record.id;
}

const ACTION_FIELD_KEYS = FIELDS.filter((f) => f.store === 'action').map((f) => f.key);

/**
 * Apply `input` to an existing record. Returns the field differences that were applied.
 * The primary action's status follows the workbook when its Summary Status changes;
 * a status set manually in the app is kept while the workbook value is unchanged.
 */
export async function updateRecord(tx: Tx, existing: FullRecord, rawInput: RecordInput, ctx: WriteContext): Promise<FieldDiff[]> {
  const input = await prepareInput(tx, rawInput, existing, ctx.cache);
  const diffs = diffRecord(existing, input);
  const changed = new Set(diffs.map((d) => d.field));
  const batchId = input.provenance.importBatchId ?? null;

  if (diffs.length === 0) {
    if (batchId) await tx.eosRecord.update({ where: { id: existing.id }, data: { lastImportBatchId: batchId } });
    return diffs;
  }

  const recordData: Record<string, unknown> = { ...storeData(input, 'record'), ...derivedRecordData(input) };
  if (changed.has('application')) recordData.applicationId = await resolveApplicationId(tx, str(input, 'application'), ctx.cache);
  if (['assetName', 'ipAddress', 'ipAddressNormalized', 'serialNumber', 'dbName'].some((k) => changed.has(k))) {
    const current = flattenRecord(existing);
    recordData.recordKey = computeRecordKey(input, current) ?? existing.recordKey;
    if (['assetName', 'ipAddress', 'ipAddressNormalized'].some((k) => changed.has(k))) {
      await tx.infrastructureAsset.update({
        where: { id: existing.assetId },
        data: storeData(input, 'asset'),
      });
    }
  }
  if (batchId) {
    recordData.lastImportBatchId = batchId;
    if (input.provenance.sourceRowNumber) recordData.sourceRowNumber = input.provenance.sourceRowNumber;
    if (input.provenance.sourceSheet) recordData.sourceSheet = input.provenance.sourceSheet;
  }
  recordData.updatedById = ctx.userId;
  await tx.eosRecord.update({ where: { id: existing.id }, data: recordData });

  if (existing.category === 'OS') {
    const data = osData(input);
    await tx.osDetail.upsert({ where: { eosRecordId: existing.id }, update: data, create: { ...(data as object), eosRecordId: existing.id } });
  }
  if (existing.category === 'DB') {
    const data = dbData(input);
    await tx.databaseDetail.upsert({ where: { eosRecordId: existing.id }, update: data, create: { ...(data as object), eosRecordId: existing.id } });
  }

  const actionDiffs = diffs.filter((d) => ACTION_FIELD_KEYS.includes(d.field));
  if (actionDiffs.length > 0) {
    const data = actionData(input, ctx.maps);
    const current = existing.actions[0];
    // Status only follows the workbook when the workbook's Summary Status itself changed.
    if (!changed.has('summaryStatus')) {
      delete data.status;
      delete data.statusOrigin;
      delete data.completedAt;
      delete data.progressPercent;
    }
    data.updatedById = ctx.userId;
    const actionId = current
      ? (await tx.eosAction.update({ where: { id: current.id }, data })).id
      : (await tx.eosAction.create({ data: { ...(data as object), eosRecordId: existing.id, isPrimary: true, title: 'EOS follow-up', createdById: ctx.userId } })).id;
    const changeSetId = randomUUID();
    await tx.eosActionHistory.createMany({
      data: actionDiffs.map((d) => ({
        actionId,
        changeSetId,
        changeType: input.provenance.origin === 'IMPORT' ? 'IMPORTED' : 'UPDATED',
        fieldName: d.field,
        oldValue: d.oldValue,
        newValue: d.newValue,
        importBatchId: batchId,
        changedById: ctx.userId,
      })),
    });
  }

  for (const s of input.snapshots ?? []) {
    await tx.eosStatusSnapshot.upsert({
      where: { eosRecordId_sourceColumn: { eosRecordId: existing.id, sourceColumn: s.sourceColumn } },
      update: { statusValue: s.statusValue, snapshotDate: s.snapshotDate, importBatchId: batchId },
      create: { ...s, eosRecordId: existing.id, importBatchId: batchId },
    });
  }
  if (input.sourceValues?.length) {
    await tx.eosRecordSourceValue.deleteMany({ where: { eosRecordId: existing.id } });
    await tx.eosRecordSourceValue.createMany({
      data: input.sourceValues.map((s) => ({ ...s, eosRecordId: existing.id, importBatchId: batchId })),
    });
  }
  return diffs;
}
