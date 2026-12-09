import path from 'node:path';
import { z } from 'zod';
import { backupDatabase } from './backup.js';
import { conflict } from './http.js';
import { prisma } from './prisma.js';

/** Body of POST /<module>/bulk-delete (2026-12-09): the ids ticked in the table. */
export const bulkIdsSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1, 'Select at least one row.').max(1000, 'Select at most 1,000 rows at a time.'),
});

let running = false;

/**
 * Deletes several rows of a table at once (EOS records, Patching findings, Inventory rows): the
 * database is backed up first, as for Settings → Empty data, and nothing is deleted if the backup
 * fails. Then every row goes in one transaction through the same code as a single delete, so each
 * keeps its own audit entry; `suffix` names the bulk delete and the backup file in that entry.
 * Returns the backup file.
 */
export async function runBulkDelete(rows, deleteOne) {
  if (running) throw conflict('Another bulk delete is running. Wait for it to finish.');
  running = true;
  try {
    const backupFile = await backupDatabase('pre-bulk-delete');
    const suffix = ` (bulk delete of ${rows.length}${backupFile ? `, backup ${path.basename(backupFile)}` : ''})`;
    await prisma.$transaction(
      async (tx) => {
        for (const row of rows) await deleteOne(tx, row, suffix);
      },
      { timeout: 300_000 },
    );
    return backupFile;
  } finally {
    running = false;
  }
}
