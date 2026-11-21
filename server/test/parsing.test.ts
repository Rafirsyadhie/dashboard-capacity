import { describe, expect, it } from 'vitest';
import { addMonthsUtc, parseDateCell, parseSnapshotHeader, todayUtc, toIsoDate } from '../src/lib/dates';
import { normalizeIpv4 } from '../src/lib/ip';
import { assetIdentityKey, recordKey } from '../src/domain/keys';
import { parseDb, parseFlag, parseOs } from '../src/domain/normalize';

describe('parseDateCell', () => {
  const iso = (v: unknown, keepTime = false) => {
    const r = parseDateCell(v, keepTime);
    return r.date ? (keepTime ? r.date.toISOString() : toIsoDate(r.date)) : r.status;
  };

  it('reads the text formats used in the workbook', () => {
    expect(iso('12 Jan 2027')).toBe('2027-01-12');
    expect(iso('23-Nov-26')).toBe('2026-11-23');
    expect(iso('3-Mar-27')).toBe('2027-03-03');
    expect(iso('31 Jan 2015')).toBe('2015-01-31');
    expect(iso('12 Januari 2027')).toBe('2027-01-12');
    expect(iso('2026-12-18 14:00:00.000')).toBe('2026-12-18');
    expect(iso('31/01/2027')).toBe('2027-01-31');
  });

  it('keeps wall-clock time for date-time columns', () => {
    expect(iso('2026-12-18 14:00:00.000', true)).toBe('2026-12-18T14:00:00.000Z');
  });

  it('accepts JS dates and Excel serial numbers', () => {
    expect(iso(new Date(Date.UTC(2027, 0, 12)))).toBe('2027-01-12');
    expect(iso(46399)).toBe('2027-01-12');
  });

  it('distinguishes empty, Excel errors and invalid values', () => {
    expect(parseDateCell('').status).toBe('empty');
    expect(parseDateCell(null).status).toBe('empty');
    expect(parseDateCell('#N/A').status).toBe('excel-error');
    expect(parseDateCell('31 Feb 2027').status).toBe('invalid');
    expect(parseDateCell('soon').status).toBe('invalid');
  });

  it('decodes DDMMYY snapshot headers', () => {
    const r = parseSnapshotHeader('Backup Summary Status per 170626');
    expect(r && toIsoDate(r.date)).toBe('2026-06-17');
    expect(r?.label).toBe('Backup Summary Status');
    expect(parseSnapshotHeader('Summary Status')).toBeNull();
  });

  it('clamps month arithmetic to month end', () => {
    expect(toIsoDate(addMonthsUtc(new Date(Date.UTC(2027, 2, 31)), -1))).toBe('2027-02-28');
  });

  it('computes today in the configured time zone', () => {
    // 2026-11-20 20:00 UTC is already 21 Nov in Jakarta (UTC+7)
    expect(toIsoDate(todayUtc('Asia/Jakarta', new Date('2026-11-20T20:00:00Z')))).toBe('2026-11-21');
  });
});

describe('normalizeIpv4', () => {
  it('keeps valid addresses', () => {
    expect(normalizeIpv4('10.120.4.171')).toEqual({ normalized: '10.120.4.171', method: 'valid' });
  });
  it('rebuilds values Excel turned into thousands-separated numbers', () => {
    expect(normalizeIpv4('10,120,160,137').normalized).toBe('10.120.160.137');
    expect(normalizeIpv4('10120160137').normalized).toBe('10.120.160.137');
  });
  it('cleans leading zeros', () => {
    expect(normalizeIpv4('010.120.004.171').normalized).toBe('10.120.4.171');
  });
  it('rejects values that cannot be rebuilt unambiguously', () => {
    expect(normalizeIpv4('10.120.94').method).toBe('invalid');
    expect(normalizeIpv4('1020494').method).toBe('invalid');
    expect(normalizeIpv4('').method).toBe('empty');
  });
});

describe('derived values', () => {
  it('splits OS name and version', () => {
    expect(parseOs('Windows Server 2012 R2')).toEqual({ osName: 'Windows Server', osVersion: '2012 R2' });
    expect(parseOs('Appliance OS 9.4.2-p3')).toEqual({ osName: 'Appliance OS', osVersion: '9.4.2-p3' });
    expect(parseOs('RHEL 8')).toEqual({ osName: 'Red Hat Enterprise Linux', osVersion: '8' });
  });
  it('derives DB technology and version without losing the original', () => {
    expect(parseDb('Oracle 11g Release 2')).toEqual({ dbTechnology: 'Oracle', dbVersion: '11g Release 2' });
    expect(parseDb('Microsoft SQL 2017')).toEqual({ dbTechnology: 'Microsoft SQL Server', dbVersion: '2017' });
    expect(parseDb('PostgreSQL 14.15')).toEqual({ dbTechnology: 'PostgreSQL', dbVersion: '14.15' });
    expect(parseDb('SomeNewDB 3')).toEqual({ dbTechnology: 'SomeNewDB', dbVersion: '3' });
  });
  it('reads Ya/Tidak flags and treats anything else as unknown', () => {
    expect(parseFlag('Ya')).toBe(true);
    expect(parseFlag('Tidak')).toBe(false);
    expect(parseFlag('0')).toBeNull();
    expect(parseFlag(null)).toBeNull();
  });
});

describe('matching keys', () => {
  it('never uses an IP address alone as identity', () => {
    expect(assetIdentityKey({ ipAddressNormalized: '10.1.1.1' })).toBeNull();
    expect(assetIdentityKey({ assetName: 'SRV01', ipAddressNormalized: '10.1.1.1' })).toBe('n:srv01|ip:10.1.1.1');
    expect(assetIdentityKey({ serialNumber: '7700123', ipAddressNormalized: '10.1.1.1' })).toBe('s:7700123|ip:10.1.1.1');
  });
  it('builds category-specific record keys', () => {
    expect(recordKey('OS', { assetName: 'srv01', ipAddressNormalized: '10.1.1.1' })).toBe('OS|n:srv01|ip:10.1.1.1');
    expect(recordKey('DB', { ipAddress: '10.1.1.1', dbName: 'Oracle 19c' })).toBe('DB|n:|ip:10.1.1.1|db:oracle 19c');
    expect(recordKey('HW', { serialNumber: '7700123', ipAddress: '10.1.1.2' })).toBe('HW|s:7700123|n:|ip:10.1.1.2');
    expect(recordKey('OS', {})).toBeNull();
  });
  it('separates partitions that share a frame serial number', () => {
    const a = recordKey('HW', { serialNumber: '7700123', ipAddressNormalized: '10.130.117.56' });
    const b = recordKey('HW', { serialNumber: '7700123', ipAddressNormalized: '10.130.16.101' });
    expect(a).not.toBe(b);
  });
});
