import { describe, expect, it } from 'vitest';
import { joinOs, parseOs } from '../src/domain/normalize';
import { prepareOsInput, type RecordInput } from '../src/domain/records/writer';

const input = (values: RecordInput['values']): RecordInput => ({ category: 'OS', values, provenance: { origin: 'MANUAL' } });
const stored = (osName: string | null, osVersion: string | null) => ({ osDetail: { osName, osVersion, osNormalized: joinOs(osName, osVersion) } }) as never;

describe('OS and OS Version (decided 2026-11-25)', () => {
  it('splits the workbook OS_Normalized into OS and version', () => {
    expect(parseOs('Red Hat Enterprise Linux 7.9')).toEqual({ osName: 'Red Hat Enterprise Linux', osVersion: '7.9' });
    expect(parseOs('SUSE Linux Enterprise Server 12 SP5')).toEqual({ osName: 'SUSE Linux Enterprise Server', osVersion: '12 SP5' });
    expect(parseOs('Ubuntu 20.04 LTS')).toEqual({ osName: 'Ubuntu', osVersion: '20.04 LTS' });
    expect(prepareOsInput(input({ osNormalized: 'Red Hat Enterprise Linux 7.9' })).values).toEqual({
      osNormalized: 'Red Hat Enterprise Linux 7.9',
      osName: 'Red Hat Enterprise Linux',
      osVersion: '7.9',
    });
  });
  it('uses OS and OS Version as given and rebuilds the combined value', () => {
    expect(prepareOsInput(input({ osName: 'Windows Server', osVersion: '2019' })).values.osNormalized).toBe('Windows Server 2019');
    // Only one of them: the other comes from the stored record.
    expect(prepareOsInput(input({ osVersion: '2022' }), stored('Windows Server', '2019')).values.osNormalized).toBe('Windows Server 2022');
    // Both layouts in one file: OS and OS Version win.
    expect(prepareOsInput(input({ osNormalized: 'Something 1', osName: 'Oracle Linux', osVersion: '8.9' })).values.osNormalized).toBe('Oracle Linux 8.9');
  });
  it('keeps a manual correction when the workbook value did not change', () => {
    const corrected = stored('Windows 10', 'Enterprise');
    expect(prepareOsInput(input({ osNormalized: 'Windows 10 Enterprise' }), corrected).values).toEqual({});
    expect(prepareOsInput(input({ osNormalized: 'Windows 11 Enterprise' }), corrected).values).toMatchObject({ osName: 'Windows', osVersion: '11 Enterprise' });
  });
  it('is idempotent and leaves other categories alone', () => {
    const once = prepareOsInput(input({ osNormalized: 'VMware ESXi 8.0' }));
    expect(prepareOsInput(once)).toEqual(once);
    const db: RecordInput = { category: 'DB', values: { dbName: 'Oracle 19c' }, provenance: { origin: 'MANUAL' } };
    expect(prepareOsInput(db)).toBe(db);
  });
});
