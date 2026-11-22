import { describe, expect, it } from 'vitest';
import { INVENTORY_COLUMN, INVENTORY_COLUMNS, inventoryKey, isDatabaseHost, isPhysical, isPlaceholderEmpty, mapInventoryHeaders, parseNumberCell, VIEW_LAYOUT } from '../src/domain/inventory';
import { diffInventory, parseInventoryValue, withDerived } from '../src/modules/inventory/inventory.service';

/** Headers of the inventory sheet, columns A–V, exactly as in the screenshots. */
const SHEET_HEADERS = [
  'IP_Address', 'Hostname', 'Klasifikasi', 'System Environment', 'Application', 'Function', 'Criticality', 'Group', 'PIC', 'OperatingSystem',
  'EOS_EOES_OS', 'Core', 'RAM (GB)', 'Total Disk', 'Model', 'Vendor Hardware', 'OSVendor', 'IsVirtual', 'Lokasi_Server_', 'Lokasi_VM_',
  'Database Type', 'Version',
];

describe('inventory sheet layout', () => {
  it('has the 22 columns of the sheet in order, with the exact header text', () => {
    expect(INVENTORY_COLUMNS.map((c) => c.header)).toEqual(SHEET_HEADERS);
  });
  it('recognises every sheet header, and a template round-trips', () => {
    const mapped = mapInventoryHeaders(SHEET_HEADERS.map((header, i) => ({ columnIndex: i + 1, header })));
    expect(mapped.map((m) => m.key)).toEqual(INVENTORY_COLUMNS.map((c) => c.key));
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
  it('every view shows the 22 sheet columns in sheet order, then only its own app columns', () => {
    for (const view of ['all', 'server', 'db', 'hardware'] as const) {
      const layout = VIEW_LAYOUT[view];
      expect(layout.slice(0, SHEET_HEADERS.length).map((c) => c.header), view).toEqual(SHEET_HEADERS);
      expect(layout.slice(0, SHEET_HEADERS.length).some((c) => c.app), view).toBe(false);
    }
    const appIds = (view: keyof typeof VIEW_LAYOUT) => VIEW_LAYOUT[view].filter((c) => c.app).map((c) => c.id);
    expect(appIds('all')).toEqual(['eosDb', 'eosHw', 'eosNearest']);
    expect(appIds('server')).toEqual([]);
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
  it('decides view membership like the list query', () => {
    expect(isPhysical('Physic')).toBe(true);
    expect(isPhysical('Virtual')).toBe(false);
    expect(isDatabaseHost('Database', null)).toBe(true);
    expect(isDatabaseHost('Application', 'PostgreSQL')).toBe(true);
    expect(isDatabaseHost('Web', null)).toBe(false);
  });
});
