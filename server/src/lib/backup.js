import { execFile } from 'node:child_process';
import path from 'node:path';

const BACKUP_SCRIPT = path.resolve(import.meta.dirname, '../../../scripts/backup.ps1');

/**
 * Backs up the database with scripts/backup.ps1 (same folder, file names and retention as a
 * manual backup), so it can be restored with scripts/restore.ps1. Resolves with the file path;
 * rejects when the backup did not finish. Only the Windows laptop setup has the script.
 */
export function backupDatabase(label) {
  if (process.platform !== 'win32') {
    return Promise.reject(new Error('Automatic backup is only set up for the Windows laptop. Back up the database yourself, then run npm run db:clear-data -w server.'));
  }
  const args = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', BACKUP_SCRIPT, '-Label', label, '-Quiet'];
  return new Promise((resolve, reject) => {
    execFile('powershell.exe', args, { timeout: 10 * 60_000, windowsHide: true, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      const out = `${stdout}\n${stderr}`;
      if (err) {
        const reason = out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).pop();
        reject(new Error(`The backup failed${reason ? `: ${reason}` : ''}. Nothing was removed.`));
        return;
      }
      const file = /Backup saved:\s*(.+?)\s*\([\d.,]+ MB\)/.exec(out)?.[1] ?? null;
      resolve(file);
    });
  });
}
