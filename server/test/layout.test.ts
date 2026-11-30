import { describe, expect, it } from 'vitest';
import { fieldsForCategory, SNAPSHOT_TARGET, suggestMapping } from '../src/domain/fields';
import { COMPUTED_SHEET_FIELDS, resolveLayout, SHEET_LAYOUT } from '../src/domain/sheet-layout';

const CATEGORIES = ['OS', 'DB', 'HW'] as const;

describe('workbook sheet layout', () => {
  it('matches the visible columns of each sheet in the screenshots', () => {
    expect(SHEET_LAYOUT.OS).toHaveLength(32); // A–AO without the workbook note columns, OS_Normalized split into OS + OS Version
    expect(SHEET_LAYOUT.DB).toHaveLength(13);
    expect(SHEET_LAYOUT.HW).toHaveLength(20); // the 19 visible columns + Critical (added 2026-11-27)
    expect(SHEET_LAYOUT.HW.slice(0, 4).map((c) => c.header)).toEqual(['IP Address', 'Application', 'Critical', 'Support Group']);
    expect(SHEET_LAYOUT.OS.slice(0, 3).map((c) => c.header)).toEqual(['Fullname', 'Hostname', 'IP Address']);
    expect(SHEET_LAYOUT.OS.at(-1)!.header).toBe('Backup Summary Status per DDMMYY');
    expect(SHEET_LAYOUT.OS.slice(8, 13).map((c) => c.header)).toEqual(['OS', 'OS Version', 'EOS OS Date', 'Q EOES', 'Q Penyelesaian']);
    expect(SHEET_LAYOUT.DB.map((c) => c.header)).toEqual([
      'IP Address', 'Application', 'Critical', 'Support Group', 'PIC', 'DB Name', 'EOS DB Date',
      'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Timeline', 'Remark', 'Escalation Trigger',
      'Waktu Pelaporan Tindak Lanjut', 'Summary Status',
    ]);
  });

  it('only uses fields that exist for the category', () => {
    for (const cat of CATEGORIES) {
      const keys = new Set(fieldsForCategory(cat).map((f) => f.key));
      for (const c of SHEET_LAYOUT[cat]) {
        if (c.field === SNAPSHOT_TARGET || c.field === 'ipDisplay' || COMPUTED_SHEET_FIELDS.includes(c.field)) continue;
        expect(keys.has(c.field), `${cat}: ${c.header} -> ${c.field}`).toBe(true);
      }
    }
  });

  it('is recognised by the importer, so exported sheets import unchanged', () => {
    for (const cat of CATEGORIES) {
      const layout = resolveLayout(cat, ['Backup Summary Status per 170626'], true);
      const mapped = suggestMapping(cat, layout.map((c, i) => ({ columnIndex: i + 1, header: c.header })), []);
      layout.forEach((c, i) => {
        // Computed columns (Hostname, Q EOES, Q Penyelesaian) are left unmapped by the importer.
        const expected = c.id.startsWith('snapshot:') ? SNAPSHOT_TARGET : c.field === 'ipDisplay' ? 'ipAddress' : COMPUTED_SHEET_FIELDS.includes(c.field) ? null : c.field;
        expect(mapped[i].targetField, `${cat} column ${i + 1} "${c.header}"`).toBe(expected);
      });
    }
  });

  it('expands the snapshot slot to the snapshot headers found in the data', () => {
    const headers = resolveLayout('OS', ['Backup Summary Status per 170626', 'Backup Summary Status per 010826']).map((c) => c.header);
    expect(headers.filter((h) => h.startsWith('Backup Summary Status'))).toEqual(['Backup Summary Status per 170626', 'Backup Summary Status per 010826']);
    expect(resolveLayout('OS', []).some((c) => c.id.startsWith('snapshot:'))).toBe(false);
    expect(resolveLayout('DB', ['Backup Summary Status per 170626']).some((c) => c.id.startsWith('snapshot:'))).toBe(false);
  });
});
