import { describe, expect, it } from 'vitest';
import { doneConflict, doneWithoutTindakLanjut, statusOf, statusValue } from '../src/domain/dropdowns.js';

// The starting lists (no database): Status = In Progress, Done (team rule, 2026-12-10).
describe('Summary Status: In Progress or Done, Done follows the Tindak Lanjut (2026-12-10)', () => {
  it('reads the team wording; blank and Not Started are Not started', () => {
    for (const v of ['Done', '2. Done', 'Done Terminate', 'done  upgrade', '2. Done Upgrade', 'Completed']) expect(statusOf('EOS_STATUS', v), v).toBe('COMPLETED');
    for (const v of ['In Progress', '1. In Progress', 'In Progress Completion', 'Pending', 'On Hold']) expect(statusOf('EOS_STATUS', v), v).toBe('IN_PROGRESS');
    expect(statusOf('PATCHING_STATUS', 'Not Done')).toBe('IN_PROGRESS');
    for (const v of [null, '', '  ', 'Not Started']) expect(statusOf('EOS_STATUS', v)).toBe('NOT_STARTED');
    for (const v of ['#N/A', 'Doneish', 'Waiting Vendor']) expect(statusOf('EOS_STATUS', v), v).toBe('UNMAPPED');
  });

  it('stores Done as "Done " + the Tindak Lanjut, everything else as the choice name', () => {
    expect(statusValue('EOS_STATUS', '2. Done', 'Terminate')).toBe('Done Terminate');
    expect(statusValue('EOS_STATUS', 'done', 'decommission')).toBe('Done Terminate');
    expect(statusValue('EOS_STATUS', 'Done Terminate', 'Upgrade')).toBe('Done Upgrade');
    expect(statusValue('PATCHING_STATUS', 'Done', 'Patch')).toBe('Done Patch');
    // Without a Tindak Lanjut: plain Done, or what followed Done in the file.
    expect(statusValue('EOS_STATUS', 'Done', null)).toBe('Done');
    expect(statusValue('EOS_STATUS', 'Done Terminate', '')).toBe('Done Terminate');
    expect(statusValue('EOS_STATUS', '1. In Progress', 'Upgrade')).toBe('In Progress');
    expect(statusValue('EOS_STATUS', 'Not Started', 'Upgrade')).toBeNull();
    expect(statusValue('EOS_STATUS', '#N/A', 'Upgrade')).toBe('#N/A');
  });

  it('flags a Done that names another Tindak Lanjut (the import warning)', () => {
    expect(doneConflict('EOS_STATUS', 'Done Terminate', 'Upgrade')).toEqual({ written: 'Done Terminate', saved: 'Done Upgrade' });
    expect(doneConflict('PATCHING_STATUS', 'Done Patch', 'Terminate')).toEqual({ written: 'Done Patch', saved: 'Done Terminate' });
    expect(doneConflict('EOS_STATUS', 'done  terminate', 'Terminate')).toBeNull();
    expect(doneConflict('EOS_STATUS', 'Done', 'Upgrade')).toBeNull();
    expect(doneConflict('EOS_STATUS', 'Done Terminate', null)).toBeNull();
  });

  it('needs a Tindak Lanjut before Done in the app, and leaves a Done from a file alone', () => {
    expect(doneWithoutTindakLanjut('EOS_STATUS', { status: 'Done', tindakLanjut: null }, null)).toBe('status');
    expect(doneWithoutTindakLanjut('EOS_STATUS', { status: 'Done', tindakLanjut: 'Upgrade' }, null)).toBeNull();
    expect(doneWithoutTindakLanjut('EOS_STATUS', { status: 'Done', tindakLanjut: null }, { status: 'In Progress', tindakLanjut: null })).toBe('status');
    expect(doneWithoutTindakLanjut('EOS_STATUS', { status: 'Done Upgrade', tindakLanjut: ' ' }, { status: 'Done Upgrade', tindakLanjut: 'Upgrade' })).toBe('tindakLanjut');
    expect(doneWithoutTindakLanjut('PATCHING_STATUS', { status: 'Done', tindakLanjut: null }, { status: 'Done', tindakLanjut: null })).toBeNull();
    expect(doneWithoutTindakLanjut('EOS_STATUS', { status: 'In Progress', tindakLanjut: null }, null)).toBeNull();
  });
});
