import { describe, expect, it } from 'vitest';
import { SKIP_COLUMN, suggestMapping } from '../src/domain/fields.js';

const h = (headers) => headers.map((header, i) => ({ columnIndex: i + 1, header }));

describe('suggestMapping', () => {
  it('maps the EOS OS headers seen in the workbook', () => {
    const headers = h([
      'Name', 'IP_Address', 'IP_Address', 'SystemEnvironment', 'Application', 'Critical', 'Support Group', 'PIC',
      'OS_Normalized', 'EOS_EOES_OS', 'Q EOES', 'Q Penyelesaian', 'Tahun EOS', 'Kategori Nota tahun', 'EOES/Near?',
      'SerialNumber', 'Environment', 'Hardware Vendor', 'Model', 'Lokasi Server', 'Jenis Jaringan', 'EOS_Action',
      'EOSActionTargetDate', 'EOS_Remarks', 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Timeline',
      'Ada ESU/Eksepsi? Apakah sudah beli ESU atau ada dokumen izin 2 Direktur?Ya/Tidak',
      'Terminate? Apakah akan/sudah terminate?Ya/Tidak',
      'Menunggu Proyek? Apakah tertahan karena\nmenunggu aplikasi/HW baru siap?Ya/Tidak',
      'Upgrade? Apakah akan menaikkan versi OS?Ya/Tidak',
      'Manage? Menyusun Eksepsi untuk aset EoES?Ya/Tidak',
      'Tidak ada kejelasan? Belum ada action plan sama sekali dari SME?Ya/Tidak',
      'Remark', 'Escalation Trigger', 'Waktu Pelaporan Tindak Lanjut', "OS Januari '26", 'Cek OS M vs Jan26',
      'Summary Status', 'Backup Summary Status per 170626', 'LKTI OJK', 'XX',
    ]);
    const m = suggestMapping('OS', headers, []);
    const target = (i) => m[i - 1].targetField;
    expect(target(1)).toBe('assetName');
    expect(target(2)).toBe('ipAddress');
    expect(target(3)).toBe('ipAddressNormalized');
    expect(target(10)).toBe('eosDate');
    // Q EOES and Q Penyelesaian are workbook formulas the app computes: not imported.
    expect(target(11)).toBeNull();
    expect(target(12)).toBeNull();
    expect(target(25)).toBe('tindakLanjut');
    // Backup Summary Status per DDMMYY is no longer a field (removed 2026-12-02): kept as an original cell only.
    expect(target(39)).toBeNull();
    expect(m.filter((c) => c.targetField === null).map((c) => c.columnIndex)).toEqual([11, 12, 39]);
    // Workbook note columns (decision flags, OS Januari '26, Cek OS, LKTI OJK, XX) are not data: Don't import.
    expect(m.filter((c) => c.targetField === SKIP_COLUMN).map((c) => c.columnIndex)).toEqual([27, 28, 29, 30, 31, 32, 36, 37, 40, 41]);
    expect(m[39]).toMatchObject({ matchedBy: 'note' });
  });

  it('reads OS_Normalized (split on import) and the app layout with OS + OS Version', () => {
    expect(suggestMapping('OS', h(['Name', 'OS_Normalized']), [])[1].targetField).toBe('osNormalized');
    expect(suggestMapping('OS', h(['Name', 'OS', 'OS Version']), []).map((c) => c.targetField)).toEqual(['assetName', 'osName', 'osVersion']);
  });

  it('reads the EOS date headers EOS OS Date / EOS DB Date / EOS HW Date (renamed 2026-11-30)', () => {
    expect(suggestMapping('OS', h(['Name', 'EOS OS Date']), [])[1].targetField).toBe('eosDate');
    expect(suggestMapping('DB', h(['IP_Address', 'EOS DB Date']), [])[1].targetField).toBe('eosDate');
    expect(suggestMapping('HW', h(['SerialNumber', 'EOS HW Date']), [])[1].targetField).toBe('eosDate');
  });

  it('reads the tidied OS headers (2026-11-30) as well as the workbook ones', () => {
    const tidied = ['Name', 'IP Address', 'IP Address', 'System Environment', 'Serial Number', 'EOS Action', 'EOS Action Target Date', 'EOS Remarks', 'OS Normalized'];
    expect(suggestMapping('OS', h(tidied), []).map((c) => c.targetField)).toEqual(
      ['assetName', 'ipAddress', 'ipAddressNormalized', 'systemEnvironment', 'serialNumber', 'eosAction', 'eosActionTargetDate', 'eosRemarks', 'osNormalized']);
  });

  it('reads Tindak Lanjut under its new header (2026-12-09) and the old workbook ones', () => {
    for (const header of ['Tindak Lanjut', 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Tindak Lanjut (Upgrade, Terminate, atau Manage)']) {
      for (const cat of ['OS', 'DB', 'HW']) {
        expect(suggestMapping(cat, h(['Application', header, 'Waktu Pelaporan Tindak Lanjut']), []).map((c) => c.targetField), `${cat}: ${header}`)
          .toEqual(['application', 'tindakLanjut', 'waktuPelaporanTindakLanjut']);
      }
    }
  });

  it('still reads the old workbook headers EOS_EOES_OS, EOES of DB and EOS_EOES_HW', () => {
    expect(suggestMapping('OS', h(['Name', 'EOS_EOES_OS']), [])[1].targetField).toBe('eosDate');
    expect(suggestMapping('DB', h(['IP_Address', 'EOES of DB']), [])[1].targetField).toBe('eosDate');
    expect(suggestMapping('HW', h(['SerialNumber', 'EOS_EOES_HW']), [])[1].targetField).toBe('eosDate');
  });

  it('still reads the older OS EOS date header EOS_EOES', () => {
    expect(suggestMapping('OS', h(['Name', 'EOS_EOES']), [])[1].targetField).toBe('eosDate');
  });

  it('ignores a saved mapping to a field that no longer exists', () => {
    const m = suggestMapping('OS', h(['Name', 'Old Column']), [{ sourceHeader: 'Old Column', occurrence: 1, targetField: 'lktiOjk' }]);
    expect(m[1].targetField).toBeNull();
  });

  it('uses category-specific EOS date headers', () => {
    expect(suggestMapping('DB', h(['IP_Address', 'DB Name', 'EOS of DB']), [])[2].targetField).toBe('eosDate');
    expect(suggestMapping('HW', h(['SerialNumber', 'EOS Date']), [])[1].targetField).toBe('eosDate');
    expect(suggestMapping('HW', h(['SerialNumber', 'EOS_EOES_HW']), [])[1].targetField).toBe('eosDate');
    expect(suggestMapping('HW', h(['SerialNumber', 'EOSEOES_WIB']), [])[1].targetField).toBe('eosDate');
    // OS-only columns are not offered for other categories
    expect(suggestMapping('DB', h(['OS_Normalized']), [])[0].targetField).toBeNull();
  });

  it('leaves unknown columns unmapped (they are still preserved as source values)', () => {
    const m = suggestMapping('HW', h(['SerialNumber', 'Kolom Rahasia']), []);
    expect(m[1]).toMatchObject({ targetField: null, matchedBy: null });
  });

  it('never maps two columns to the same field', () => {
    const m = suggestMapping('OS', h(['Remark', 'Remarks']), []);
    expect(m[0].targetField).toBe('remark');
    expect(m[1].targetField).toBeNull();
  });

  it('applies saved mappings first, including explicit "do not map"', () => {
    const saved = [
      { sourceHeader: 'Server', occurrence: 1, targetField: 'assetName' },
      { sourceHeader: 'Remark', occurrence: 1, targetField: '' },
    ];
    const m = suggestMapping('OS', h(['Server', 'Remark']), saved);
    expect(m[0]).toMatchObject({ targetField: 'assetName', matchedBy: 'saved' });
    expect(m[1]).toMatchObject({ targetField: null, matchedBy: 'saved' });
  });

  it("remembers Don't import, and a note column the team chose to keep (2026-12-10)", () => {
    const saved = [
      { sourceHeader: 'Kolom Coretan', occurrence: 1, targetField: SKIP_COLUMN },
      { sourceHeader: 'LKTI OJK', occurrence: 1, targetField: '' },
    ];
    const m = suggestMapping('OS', h(['Name', 'Kolom Coretan', 'LKTI OJK', 'XX']), saved);
    expect(m.map((c) => c.targetField)).toEqual(['assetName', SKIP_COLUMN, null, SKIP_COLUMN]);
    expect(m.map((c) => c.matchedBy)).toEqual(['alias', 'saved', 'saved', 'note']);
  });
});
