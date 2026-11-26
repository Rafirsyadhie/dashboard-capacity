import { describe, expect, it } from 'vitest';
import { applyHwModelRef, hwModelKey, type HwModelRefs } from '../src/domain/hardware-models';
import type { RecordInput } from '../src/domain/records/writer';

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const refs: HwModelRefs = new Map([[hwModelKey('PowerEdge R740')!, { id: 1, vendor: 'Dell Inc.', model: 'PowerEdge R740', eosDate: d('2027-03-04') }]]);
const input = (values: RecordInput['values'], category: RecordInput['category'] = 'HW'): RecordInput => ({ category, values, raws: { eosDate: '04/03/2028' }, provenance: { origin: 'IMPORT' } });

describe('hardware model reference', () => {
  it('matches models without regard to case or extra spaces', () => {
    expect(hwModelKey('  poweredge   R740 ')).toBe(hwModelKey('PowerEdge R740'));
    expect(hwModelKey('')).toBeNull();
    expect(hwModelKey(null)).toBeNull();
  });

  it('puts the model EOS date on a HW input and reports the date it replaced', () => {
    const r = applyHwModelRef(input({ hardwareModel: 'POWEREDGE R740', eosDate: d('2028-03-04') }), null, refs);
    expect(r.ref?.model).toBe('PowerEdge R740');
    expect(r.input.values.eosDate).toEqual(d('2027-03-04'));
    expect(r.replaced).toEqual(d('2028-03-04'));
    expect(r.input.raws?.eosDate).toBeUndefined();
  });

  it('uses the stored model when the input does not carry one; idempotent', () => {
    const once = applyHwModelRef(input({ eosDate: d('2027-03-04') }), { hardwareModel: 'PowerEdge R740' }, refs);
    expect(once.replaced).toBeNull();
    const twice = applyHwModelRef(once.input, { hardwareModel: 'PowerEdge R740' }, refs);
    expect(twice.input.values).toEqual(once.input.values);
  });

  it('leaves models without an entry, and other categories, untouched', () => {
    const other = input({ hardwareModel: 'ProLiant DL380 Gen10', eosDate: d('2028-01-31') });
    expect(applyHwModelRef(other, null, refs).input).toBe(other);
    const os = input({ hardwareModel: 'PowerEdge R740', eosDate: d('2030-01-01') }, 'OS');
    expect(applyHwModelRef(os, null, refs).input).toBe(os);
  });
});
