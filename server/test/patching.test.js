import { describe, expect, it } from 'vitest';
import { mapPatchingHeaders, PATCHING_COLUMN, PATCHING_COLUMNS, PATCHING_FILE_COLUMNS, PATCHING_LAYOUT, PATCHING_STORED_COLUMNS, patchingKey } from '../src/domain/patching.js';
import { parseDateCell } from '../src/lib/dates.js';
import { diffPatching, parsePatchingValue, withDerived } from '../src/modules/patching/patching.service.js';

/** The file's columns A–O as the app shows and templates them (structure of 2026-12-10). */
const FILE_HEADERS = [
  'IP Address', 'App Name', 'Plugin Name', 'Plugin Text', 'Solution', 'PIC', 'Group', 'Vuln Status', 'First Seen', 'Aging Days',
  'CVE', 'Exploit Available', 'Response SME', 'Remarks', 'Validasi Tim VA',
];
/** The follow-up columns filled in the app, and Count Days. */
const FOLLOW_UP_HEADERS = ['Tindak Lanjut', 'Timeline', 'Count Days', 'Status'];
/** The headers as written in the team's file. */
const TEAM_FILE = [
  'ip', 'appname', 'pluginName', 'pluginText', 'solution', 'pic', 'group', 'vuln_status', 'firstSeen', 'agingDays',
  'cve', 'exploitAvailable', 'Response SME', 'Remarks', 'Validasi Tim VA',
];

describe('patching sheet layout', () => {
  it('has the file columns A–O, then the follow-up, then the app columns SLA due, Priority and Action status', () => {
    expect(PATCHING_COLUMNS.map((c) => c.header)).toEqual([...FILE_HEADERS, ...FOLLOW_UP_HEADERS]);
    expect(PATCHING_FILE_COLUMNS.map((c) => c.header)).toEqual(FILE_HEADERS);
    expect(PATCHING_LAYOUT.map((c) => c.header)).toEqual([...FILE_HEADERS, ...FOLLOW_UP_HEADERS, 'SLA due', 'Priority', 'Action status']);
    expect(PATCHING_LAYOUT.filter((c) => c.app).map((c) => c.id)).toEqual(['slaDue', 'priority', 'actionStatus']);
  });
  it('has no SLA CISO, Aging Status, Priority CISO, DAC or Note column', () => {
    for (const key of ['slaCiso', 'agingStatus', 'priorityCiso', 'dac', 'note', 'department']) expect(PATCHING_COLUMN.has(key)).toBe(false);
  });
  it('computes Count Days (the sheet formula) instead of storing it', () => {
    expect(PATCHING_COLUMNS.filter((c) => c.computed).map((c) => c.key)).toEqual(['countDays']);
    expect(PATCHING_STORED_COLUMNS.map((c) => c.key)).not.toContain('countDays');
  });
  it('reads the app headers and a template round-trips', () => {
    const mapped = mapPatchingHeaders([...FILE_HEADERS, ...FOLLOW_UP_HEADERS].map((header, i) => ({ columnIndex: i + 1, header })));
    expect(mapped.map((m) => m.key)).toEqual(PATCHING_COLUMNS.map((c) => c.key));
  });
  it("reads the team's file headers A–O", () => {
    const mapped = mapPatchingHeaders(TEAM_FILE.map((header, i) => ({ columnIndex: i + 1, header })));
    expect(mapped.map((m) => m.key)).toEqual(PATCHING_FILE_COLUMNS.map((c) => c.key));
  });
  it('reads the old Dept / Department header as Group; the removed columns are kept only as original values', () => {
    const old = ['ip', 'Dept', 'agingStatus', 'sla_ciso', 'priority_ciso', 'DAC', 'Note', 'Remark'];
    const mapped = mapPatchingHeaders(old.map((header, i) => ({ columnIndex: i + 1, header })));
    expect(mapped.map((m) => m.key)).toEqual(['ipAddress', 'groupName', null, null, null, null, null, 'remark']);
    expect(mapPatchingHeaders([{ columnIndex: 1, header: 'Department' }])[0].key).toBe('groupName');
  });
  it('recognises variants, ignores unknown headers and repeated columns', () => {
    const mapped = mapPatchingHeaders([
      { columnIndex: 1, header: 'IP Address' },
      { columnIndex: 2, header: 'Plugin Name' },
      { columnIndex: 3, header: 'GROUP' },
      { columnIndex: 4, header: 'aging_days' },
      { columnIndex: 5, header: 'Something else' },
      { columnIndex: 6, header: 'ip' },
    ]);
    // IP Address is the app's own header, so it wins over the file's ip.
    expect(mapped.map((m) => m.key)).toEqual(['ipAddress', 'pluginName', 'groupName', 'agingDays', null, null]);
    expect(mapped[5].duplicate).toBe(true);
  });
});

describe('patching values', () => {
  it('reads First Seen as written in the sheet, keeping the time', () => {
    const col = PATCHING_COLUMN.get('firstSeen');
    expect(parsePatchingValue(col, 'Oct 29, 2026 @ 05:20:17.000')).toEqual({ value: new Date('2026-10-29T05:20:17Z'), raw: 'Oct 29, 2026 @ 05:20:17.000' });
    expect(parsePatchingValue(col, 'May 28, 2024 @ 10:53:46.000').value).toEqual(new Date('2024-05-28T10:53:46Z'));
    expect(parsePatchingValue(col, '2026-10-29T05:20').value).toEqual(new Date('2026-10-29T05:20:00Z'));
    expect(parsePatchingValue(col, 'kemarin')).toMatchObject({ value: null, raw: 'kemarin', problem: 'invalid-date' });
    // Other date columns still drop the time.
    expect(parseDateCell('Oct 29, 2026 @ 05:20:17.000').date).toEqual(new Date('2026-10-29T00:00:00Z'));
  });
  it('reads Timeline in the sheet format 22-Oct-26', () => {
    expect(parsePatchingValue(PATCHING_COLUMN.get('timeline'), '22-Oct-26').value).toEqual(new Date('2026-10-22T00:00:00Z'));
  });
  it('reads numbers and flags bad ones', () => {
    expect(parsePatchingValue(PATCHING_COLUMN.get('agingDays'), '180')).toEqual({ value: 180 });
    expect(parsePatchingValue(PATCHING_COLUMN.get('agingDays'), 180)).toEqual({ value: 180 });
    expect(parsePatchingValue(PATCHING_COLUMN.get('agingDays'), 'banyak')).toMatchObject({ value: null, problem: 'invalid-number' });
    expect(parsePatchingValue(PATCHING_COLUMN.get('agingDays'), '2.5')).toMatchObject({ value: 3, problem: 'not-integer' });
  });
  it('keeps line breaks in long text and flags Excel errors and invalid IPs', () => {
    expect(parsePatchingValue(PATCHING_COLUMN.get('remark'), 'Baris 1\r\n  Baris 2 ').value).toBe('Baris 1\nBaris 2');
    expect(parsePatchingValue(PATCHING_COLUMN.get('pic'), '#N/A')).toMatchObject({ value: null, problem: 'excel-error' });
    expect(parsePatchingValue(PATCHING_COLUMN.get('ipAddress'), '10.1.1')).toMatchObject({ value: '10.1.1', problem: 'invalid-ip' });
    expect(parsePatchingValue(PATCHING_COLUMN.get('ipAddress'), '10,120,114,198')).toEqual({ value: '10.120.114.198' });
  });
  it('derives the normalised IP and the key (ip + pluginName)', () => {
    const v = withDerived({ ipAddress: ' 10.204.2.248 ', pluginName: '  RHEL 8 :  kernel (RHSA-2024:1404) ' });
    expect(v.ipAddressNormalized).toBe('10.204.2.248');
    expect(v.identityKey).toBe('ip:10.204.2.248|p:rhel 8 : kernel (rhsa-2024:1404)');
    expect(patchingKey({})).toBeNull();
  });
  it('lists only the fields that changed', () => {
    expect(diffPatching({ tindakLanjut: 'Patch', agingDays: 180 }, { tindakLanjut: 'Terminate', agingDays: 180 })).toEqual([{ field: 'tindakLanjut', oldValue: 'Patch', newValue: 'Terminate' }]);
  });
});
