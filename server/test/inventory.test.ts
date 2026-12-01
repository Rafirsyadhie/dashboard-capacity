import { describe, expect, it } from 'vitest';
import { INVENTORY_COLUMN, INVENTORY_COLUMNS, INVENTORY_SHEET, inventoryKey, isDatabaseHost, isPhysical, isPlaceholderEmpty, mapInventoryHeaders, parseNumberCell, VIEW_LAYOUT } from '../src/domain/inventory';
import { diffInventory, parseInventoryValue, withDerived } from '../src/modules/inventory/inventory.service';

/** Headers of the team's inventory sheet, columns A–V, exactly as in the screenshots. */
const TEAM_HEADERS = [
  'IP_Address', 'Hostname', 'Klasifikasi', 'System Environment', 'Application', 'Function', 'Criticality', 'Group', 'PIC', 'OperatingSystem',
  'EOS_EOES_OS', 'Core', 'RAM (GB)', 'Total Disk', 'Model', 'Vendor Hardware', 'OSVendor', 'IsVirtual', 'Lokasi_Server_', 'Lokasi_VM_',
  'Database Type', 'Version',
];
/**
 * As the app shows, exports and templates them: Fullname, the derived Hostname, then the rest,
 * with OperatingSystem split into OS and OS Version (decided 2026-11-25) and the headers tidied
 * (EOS_EOES_OS -> EOS OS Date, IP_Address -> IP Address, OSVendor -> OS Vendor, ...; 2026-11-30).
 */
const APP_NAME: Record<string, string[]> = {
  OperatingSystem: ['OS', 'OS Version'], EOS_EOES_OS: ['EOS OS Date'], OSVendor: ['OS Vendor'], IsVirtual: ['Is Virtual'],
  Lokasi_Server_: ['Lokasi Server'], Lokasi_VM_: ['Lokasi VM'],
};
const SHEET_HEADERS = ['Fullname', 'Hostname', 'IP Address', ...TEAM_HEADERS.slice(2).flatMap((h) => APP_NAME[h] ?? [h])];

describe('inventory sheet layout', () => {
  it('shows Fullname and the derived Hostname first, then the other sheet columns', () => {
    expect(INVENTORY_SHEET.map((c) => c.header)).toEqual(SHEET_HEADERS);
    expect(INVENTORY_SHEET.filter((c) => c.derived).map((c) => c.key)).toEqual(['shortHostname']);
  });
  it('a template round-trips: Fullname is stored, the derived Hostname is ignored', () => {
    const mapped = mapInventoryHeaders(SHEET_HEADERS.map((header, i) => ({ columnIndex: i + 1, header })));
    expect(mapped.map((m) => m.key)).toEqual(INVENTORY_SHEET.map((c) => (c.derived ? null : c.key)));
    expect(mapped[1].duplicate).toBe(true);
  });
  it("still reads the team's sheet, where Hostname holds the full name", () => {
    const mapped = mapInventoryHeaders(TEAM_HEADERS.map((header, i) => ({ columnIndex: i + 1, header })));
    expect(mapped.slice(0, 2).map((m) => m.key)).toEqual(['ipAddress', 'hostname']);
    expect(mapped.every((m) => m.key)).toBe(true);
  });
  it('reads EOS OS Date and the old EOS_EOES_OS header into the same field', () => {
    for (const header of ['EOS OS Date', 'EOS_EOES_OS', 'eos os date', 'EOS EOES OS']) {
      expect(mapInventoryHeaders([{ columnIndex: 1, header }])[0].key, header).toBe('eosOsDate');
    }
  });
  it('lets Fullname win over Hostname whatever the column order', () => {
    const mapped = mapInventoryHeaders([
      { columnIndex: 1, header: 'Hostname' },
      { columnIndex: 2, header: 'Fullname' },
    ]);
    expect(mapped.map((m) => m.key)).toEqual([null, 'hostname']);
  });
  it('recognises common variants and ignores unknown or repeated headers', () => {
    const mapped = mapInventoryHeaders([
      { columnIndex: 1, header: 'IP Address' },
      { columnIndex: 2, header: ' hostname ' },
      { columnIndex: 3, header: 'Operating System' },
      { columnIndex: 4, header: 'Lokasi_Server' },
      { columnIndex: 5, header: 'Something else' },
      { columnIndex: 6, header: 'Hostname' },
    ]);
    expect(mapped.map((m) => m.key)).toEqual(['ipAddress', 'hostname', 'operatingSystem', 'lokasiServer', null, null]);
  });
  it('every view shows the sheet columns in order, then only its own app columns', () => {
    for (const view of ['all', 'server', 'db', 'hardware'] as const) {
      const layout = VIEW_LAYOUT[view];
      expect(layout.slice(0, SHEET_HEADERS.length).map((c) => c.header), view).toEqual(SHEET_HEADERS);
      expect(layout.slice(0, SHEET_HEADERS.length).some((c) => c.app), view).toBe(false);
    }
    const appIds = (view: keyof typeof VIEW_LAYOUT) => VIEW_LAYOUT[view].filter((c) => c.app).map((c) => c.id);
    expect(appIds('all')).toEqual(['eosOs', 'eosDb', 'eosHw', 'eosNearest']);
    expect(appIds('server')).toEqual(['eosOs']);
    expect(appIds('db')).toEqual(['eosDb']);
    expect(appIds('hardware')).toEqual(['eosHw']);
  });
});

describe('inventory values', () => {
  it('parses numbers written in Indonesian or English style', () => {
    expect(parseNumberCell(3000)).toBe(3000);
    expect(parseNumberCell('3000')).toBe(3000);
    expect(parseNumberCell('3.000')).toBe(3000);
    expect(parseNumberCell('1,5')).toBe(1.5);
    expect(parseNumberCell('1.024,5')).toBe(1024.5);
    expect(parseNumberCell('1,024.5')).toBe(1024.5);
    expect(parseNumberCell('20 GB')).toBe(20);
    expect(parseNumberCell('')).toBeNull();
    expect(parseNumberCell('-')).toBeNull();
    expect(parseNumberCell('banyak')).toBeUndefined();
  });
  it('treats "(kosong karena bukan DB)" as empty', () => {
    expect(isPlaceholderEmpty('(kosong karena bukan DB)')).toBe(true);
    expect(isPlaceholderEmpty('DB1')).toBe(false);
    expect(parseInventoryValue(INVENTORY_COLUMN.get('databaseType')!, '(kosong karena bukan DB)').value).toBeNull();
  });
  it('reads dates, keeps invalid dates as text and flags them', () => {
    const col = INVENTORY_COLUMN.get('eosOsDate')!;
    expect(parseInventoryValue(col, new Date(Date.UTC(2027, 0, 1)), '2027-01-01').value).toEqual(new Date('2027-01-01T00:00:00Z'));
    expect(parseInventoryValue(col, '1/1/2027').value).toEqual(new Date('2027-01-01T00:00:00Z'));
    const bad = parseInventoryValue(col, 'TBD');
    expect(bad.value).toBeNull();
    expect(bad.raw).toBe('TBD');
    expect(bad.problem).toBe('invalid-date');
  });
  it('flags Excel errors, invalid IPs, long text and fractional cores', () => {
    expect(parseInventoryValue(INVENTORY_COLUMN.get('pic')!, '#N/A')).toMatchObject({ value: null, problem: 'excel-error' });
    expect(parseInventoryValue(INVENTORY_COLUMN.get('ipAddress')!, 'xx.xxx.xxx.xxx')).toMatchObject({ value: 'xx.xxx.xxx.xxx', problem: 'invalid-ip' });
    expect(parseInventoryValue(INVENTORY_COLUMN.get('isVirtual')!, 'x'.repeat(30))).toMatchObject({ problem: 'too-long' });
    expect(parseInventoryValue(INVENTORY_COLUMN.get('core')!, '2.5')).toMatchObject({ value: 3, problem: 'not-integer' });
    expect(parseInventoryValue(INVENTORY_COLUMN.get('core')!, 10)).toEqual({ value: 10 });
  });
  it('stores a recoverable IP in its dotted form', () => {
    const col = INVENTORY_COLUMN.get('ipAddress')!;
    expect(parseInventoryValue(col, '10,120,114,198')).toEqual({ value: '10.120.114.198' });
    expect(parseInventoryValue(col, 10120114198, '10,120,114,198')).toEqual({ value: '10.120.114.198' });
    expect(parseInventoryValue(col, '010.120.004.171')).toEqual({ value: '10.120.4.171' });
  });
  it('derives the normalised IP and the key (IP + hostname + database type)', () => {
    const v = withDerived({ ipAddress: '10,120,160,137', hostname: 'App01', databaseType: 'Oracle' });
    expect(v.ipAddressNormalized).toBe('10.120.160.137');
    expect(v.identityKey).toBe('ip:10.120.160.137|h:app01|db:oracle');
    expect(inventoryKey({})).toBeNull();
    expect(inventoryKey({ hostname: 'web01' })).toBe('ip:|h:web01|db:');
  });
  it('lists only the fields that changed', () => {
    const changes = diffInventory({ hostname: 'a', core: 4, eosOsDate: new Date('2027-01-01T00:00:00Z') }, { hostname: 'a', core: 8, eosOsDate: new Date('2027-01-01T00:00:00Z') });
    expect(changes).toEqual([{ field: 'core', oldValue: '4', newValue: '8' }]);
  });
  it("splits the sheet's OperatingSystem into OS and OS Version", () => {
    expect(withDerived({ operatingSystem: 'Red Hat Enterprise Linux 7.9' })).toMatchObject({ osName: 'Red Hat Enterprise Linux', osVersion: '7.9', operatingSystem: 'Red Hat Enterprise Linux 7.9' });
    expect(withDerived({ operatingSystem: 'Windows Server 2012 R2' })).toMatchObject({ osName: 'Windows Server', osVersion: '2012 R2' });
    expect(withDerived({ operatingSystem: 'RHEL 8.10' })).toMatchObject({ osName: 'Red Hat Enterprise Linux', osVersion: '8.10' });
    expect(withDerived({ operatingSystem: null })).toMatchObject({ osName: null, osVersion: null, operatingSystem: null });
  });
  it('rebuilds the combined OS from OS and OS Version (a manual correction)', () => {
    const base = { osName: 'Windows', osVersion: '10 Enterprise', operatingSystem: 'Windows 10 Enterprise' };
    expect(withDerived({ osName: 'Windows 10', osVersion: 'Enterprise' }, base)).toMatchObject({ operatingSystem: 'Windows 10 Enterprise' });
    expect(withDerived({ osVersion: '11' }, base)).toMatchObject({ operatingSystem: 'Windows 11' });
    expect(diffInventory(base, withDerived({ osName: 'Windows 10', osVersion: 'Enterprise' }, base)).map((c) => c.field)).toEqual(['osName', 'osVersion']);
  });
  it('accepts both file layouts: OperatingSystem alone, or OS + OS Version (which then win)', () => {
    const old = mapInventoryHeaders([{ columnIndex: 1, header: 'Hostname' }, { columnIndex: 2, header: 'OperatingSystem' }]);
    expect(old.map((m) => m.key)).toEqual(['hostname', 'operatingSystem']);
    const both = mapInventoryHeaders([{ columnIndex: 1, header: 'OperatingSystem' }, { columnIndex: 2, header: 'OS' }, { columnIndex: 3, header: 'OS Version' }]);
    expect(both.map((m) => m.key)).toEqual([null, 'osName', 'osVersion']);
    expect(both[0].duplicate).toBe(true);
  });
  it('decides view membership like the list query', () => {
    expect(isPhysical('Physic')).toBe(true);
    expect(isPhysical('Virtual')).toBe(false);
    expect(isDatabaseHost('Database', null)).toBe(true);
    expect(isDatabaseHost('Application', 'PostgreSQL')).toBe(true);
    expect(isDatabaseHost('Web', null)).toBe(false);
  });
});
