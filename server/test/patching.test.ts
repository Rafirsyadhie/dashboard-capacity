import { describe, expect, it } from 'vitest';
import { mapPatchingHeaders, PATCHING_COLUMN, PATCHING_COLUMNS, PATCHING_LAYOUT, PATCHING_STORED_COLUMNS, patchingKey } from '../src/domain/patching';
import { parseDateCell } from '../src/lib/dates';
import { diffPatching, parsePatchingValue, withDerived } from '../src/modules/patching/patching.service';

/** Headers as the app shows and templates them: the sheet's columns A–R, tidied (2026-11-30), Dept shown as Department. */
const SHEET_HEADERS = [
  'IP Address', 'App Name', 'Plugin Name', 'Solution', 'First Seen', 'PIC', 'Department', 'Aging Status', 'SLA CISO', 'Vuln Status',
  'Priority CISO', 'Tindak Lanjut', 'Timeline', 'Count Days', 'Status', 'DAC', 'Remark', 'Note',
];
/** The team's own headers for the same columns (CISO misspelled as cisa). */
const TEAM_NAME: Record<string, string> = {
  'IP Address': 'ip', 'App Name': 'appname', 'Plugin Name': 'pluginName', Solution: 'solution', PIC: 'pic', Department: 'Dept',
  'Aging Status': 'agingStatus', 'SLA CISO': 'sla_cisa', 'Vuln Status': 'vuln_status', 'Priority CISO': 'priority_cisa',
};

describe('patching sheet layout', () => {
  it('has the 18 sheet columns in order, then the app columns SLA due, Priority and Action status', () => {
    expect(PATCHING_COLUMNS.map((c) => c.header)).toEqual(SHEET_HEADERS);
    expect(PATCHING_LAYOUT.map((c) => c.header)).toEqual([...SHEET_HEADERS, 'SLA due', 'Priority', 'Action status']);
    expect(PATCHING_LAYOUT.filter((c) => c.app).map((c) => c.id)).toEqual(['slaDue', 'priority', 'actionStatus']);
  });
  it('computes Count Days (the sheet formula) instead of storing it', () => {
    expect(PATCHING_COLUMNS.filter((c) => c.computed).map((c) => c.key)).toEqual(['countDays']);
    expect(PATCHING_STORED_COLUMNS.map((c) => c.key)).not.toContain('countDays');
  });
  it('reads the sheet headers and a template round-trips', () => {
    const mapped = mapPatchingHeaders(SHEET_HEADERS.map((header, i) => ({ columnIndex: i + 1, header })));
    expect(mapped.map((m) => m.key)).toEqual(PATCHING_COLUMNS.map((c) => c.key));
  });
  it("reads the team's sheet: Dept as Department, sla_cisa / priority_cisa (CISO misspelled) as the CISO columns, Column2 and Column3 not imported", () => {
    const team = [...SHEET_HEADERS.map((h) => TEAM_NAME[h] ?? h), 'Column2', 'Column3'];
    const mapped = mapPatchingHeaders(team.map((header, i) => ({ columnIndex: i + 1, header })));
    expect(mapped.map((m) => m.key)).toEqual([...PATCHING_COLUMNS.map((c) => c.key), null, null]);
  });
  it('still reads the earlier app headers ip, appname, pluginName, sla_ciso, vuln_status, priority_ciso', () => {
    const old = ['ip', 'appname', 'pluginName', 'solution', 'pic', 'agingStatus', 'sla_ciso', 'vuln_status', 'priority_ciso'];
    const mapped = mapPatchingHeaders(old.map((header, i) => ({ columnIndex: i + 1, header })));
    expect(mapped.map((m) => m.key)).toEqual(['ipAddress', 'appName', 'pluginName', 'solution', 'pic', 'agingStatus', 'slaCiso', 'vulnStatus', 'priorityCiso']);
  });
  it('recognises variants, ignores unknown headers and repeated columns', () => {
    const mapped = mapPatchingHeaders([
      { columnIndex: 1, header: 'IP Address' },
      { columnIndex: 2, header: 'Plugin Name' },
      { columnIndex: 3, header: 'Dept' },
      { columnIndex: 4, header: 'Aging Status' },
      { columnIndex: 5, header: 'Something else' },
      { columnIndex: 6, header: 'ip' },
    ]);
    // IP Address is the app's own header, so it wins over the sheet's ip.
    expect(mapped.map((m) => m.key)).toEqual(['ipAddress', 'pluginName', 'department', 'agingStatus', null, null]);
    expect(mapped[5].duplicate).toBe(true);
  });
  it('reads the CISO columns under both spellings, in any case', () => {
    for (const headers of [['sla_cisa', 'priority_cisa'], ['SLA CISA', 'Priority CISA'], ['SLA_CISO', 'PRIORITY_CISO'], ['sla_ciso', 'priority_ciso']]) {
      const mapped = mapPatchingHeaders(headers.map((header, i) => ({ columnIndex: i + 1, header })));
      expect(mapped.map((m) => m.key)).toEqual(['slaCiso', 'priorityCiso']);
    }
  });
});

describe('patching values', () => {
  it('reads First Seen as written in the sheet, keeping the time', () => {
    const col = PATCHING_COLUMN.get('firstSeen')!;
    expect(parsePatchingValue(col, 'Oct 29, 2026 @ 05:20:17.000')).toEqual({ value: new Date('2026-10-29T05:20:17Z'), raw: 'Oct 29, 2026 @ 05:20:17.000' });
    expect(parsePatchingValue(col, 'May 28, 2024 @ 10:53:46.000').value).toEqual(new Date('2024-05-28T10:53:46Z'));
    expect(parsePatchingValue(col, '2026-10-29T05:20').value).toEqual(new Date('2026-10-29T05:20:00Z'));
    expect(parsePatchingValue(col, 'kemarin')).toMatchObject({ value: null, raw: 'kemarin', problem: 'invalid-date' });
    // Other date columns still drop the time.
    expect(parseDateCell('Oct 29, 2026 @ 05:20:17.000').date).toEqual(new Date('2026-10-29T00:00:00Z'));
  });
  it('reads Timeline in the sheet format 22-Oct-26', () => {
    expect(parsePatchingValue(PATCHING_COLUMN.get('timeline')!, '22-Oct-26').value).toEqual(new Date('2026-10-22T00:00:00Z'));
  });
  it('reads numbers and flags bad ones', () => {
    expect(parsePatchingValue(PATCHING_COLUMN.get('slaCiso')!, '180')).toEqual({ value: 180 });
    expect(parsePatchingValue(PATCHING_COLUMN.get('slaCiso')!, 180)).toEqual({ value: 180 });
    expect(parsePatchingValue(PATCHING_COLUMN.get('slaCiso')!, 'banyak')).toMatchObject({ value: null, problem: 'invalid-number' });
    expect(parsePatchingValue(PATCHING_COLUMN.get('slaCiso')!, '2.5')).toMatchObject({ value: 3, problem: 'not-integer' });
  });
  it('keeps line breaks in long text and flags Excel errors and invalid IPs', () => {
    expect(parsePatchingValue(PATCHING_COLUMN.get('remark')!, 'Baris 1\r\n  Baris 2 ').value).toBe('Baris 1\nBaris 2');
    expect(parsePatchingValue(PATCHING_COLUMN.get('pic')!, '#N/A')).toMatchObject({ value: null, problem: 'excel-error' });
    expect(parsePatchingValue(PATCHING_COLUMN.get('ipAddress')!, '10.1.1')).toMatchObject({ value: '10.1.1', problem: 'invalid-ip' });
    expect(parsePatchingValue(PATCHING_COLUMN.get('ipAddress')!, '10,120,114,198')).toEqual({ value: '10.120.114.198' });
  });
  it('derives the normalised IP and the key (ip + pluginName)', () => {
    const v = withDerived({ ipAddress: ' 10.204.2.248 ', pluginName: '  RHEL 8 :  kernel (RHSA-2024:1404) ' });
    expect(v.ipAddressNormalized).toBe('10.204.2.248');
    expect(v.identityKey).toBe('ip:10.204.2.248|p:rhel 8 : kernel (rhsa-2024:1404)');
    expect(patchingKey({})).toBeNull();
  });
  it('lists only the fields that changed', () => {
    expect(diffPatching({ tindakLanjut: 'Patch', slaCiso: 180 }, { tindakLanjut: 'Terminate', slaCiso: 180 })).toEqual([{ field: 'tindakLanjut', oldValue: 'Patch', newValue: 'Terminate' }]);
  });
});
