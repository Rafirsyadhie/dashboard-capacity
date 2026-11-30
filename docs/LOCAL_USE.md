# Daily use on this laptop

The application runs locally: MySQL from `D:\mysql-server` and the app on **http://localhost:4000**. Nothing is reachable from other computers (both listen on `127.0.0.1` only).

Double-click these files in the project folder (or run the `npm run local:*` equivalent in a terminal):

| File | npm command | What it does |
|---|---|---|
| `start-eos.cmd` | `npm run local:start` | Starts MySQL, rebuilds the app if the code changed, applies database migrations, makes the first backup of the day, starts the app and opens the browser. **Keep the window open** while you use the app. |
| `stop-eos.cmd` | `npm run local:stop` | Stops the app and then MySQL cleanly. (Closing the start window or pressing Ctrl+C there stops only the app.) |
| `backup-eos.cmd` | `npm run local:backup` | Makes a backup now. |
| — | `npm run local:clear-data` | Empties the EOS data before loading the real workbook (see below). |
| — | `npm run local:restore -- -File <backup>` | Restores a backup. |

After a restart of Windows, MySQL is not running; `start-eos.cmd` starts it.

## Before the first real import: clear the demo data

The database currently holds fictional demo data. Run once:

```powershell
npm run local:clear-data
```

It shows what will be removed, asks you to type `DELETE`, **backs the database up first**, then removes every EOS record, every inventory row and every patching finding together with the import and report history, and the demo entries of the hardware model reference. Users, roles, recommendation settings, value and column mappings and the audit log are kept; the audit log records the clearing.

Then import each sheet from its own page: **EOS Operating System → Import**, **EOS DB → Import**, **EOS Hardware → Import**, the inventory sheet from **Inventory → Import**, and the patching sheet from **Monitoring → Patching → Import**. Past imports are under **Import history** on each EOS page. The dashboard shows "No EOS records yet" until the first import.

After the EOS Hardware import, open **EOS Hardware → Model EOS reference**: it lists the models found on the hardware records. Add an EOS date per model (or **Add N with one EOS date** for the models whose rows already agree); every hardware record of that model then takes that date. See [BUSINESS_RULES.md §9](BUSINESS_RULES.md#9-hardware-model-reference-eos-per-model).

> Run it again later only if you deliberately want to start over: it removes real imported data too (a backup is still made first). `npm run db:seed -- --fresh` refuses to run once imported or hand-entered records exist, so demo data cannot overwrite real data by accident.

Also replace the demo accounts: create real accounts in **User Management**, deactivate `cm.rina`, `cm.bayu`, `viewer.ops`, `viewer.audit`, `viewer.patch`, `viewer.secops` and `viewer.apps`, and change the `admin` password (your name at the bottom-left → **Change password**).

## Backups

- Location: `D:\eos-backups` (or set the `EOS_BACKUP_DIR` environment variable). The newest 30 files are kept.
- Automatic: the first start of each day makes a `-daily` backup. Clearing data and restoring make `-pre-clear` / `-pre-restore` backups first.
- Each file is a complete SQL dump of the `eos_monitoring` database and can also be opened in DBeaver.
- A backup on the same laptop does not protect against losing the laptop. Copy `D:\eos-backups` to another place (USB drive or approved company storage) regularly.

## Restore

```powershell
npm run local:stop                      # the app must not be running
npm run local:restore -- -File D:\eos-backups\eos_monitoring-20261121-074033.sql
npm run local:start
```

You are asked to type `RESTORE`. The current data is backed up first (`-pre-restore`), so a restore can be undone the same way.

## Troubleshooting

| Problem | What to do |
|---|---|
| "Port 4000 is used by another program" | The development server (`npm run dev`) or another app is running. Stop it, or start on another port: `.\scripts\start.ps1 -Port 4100`. |
| "MySQL did not start" | Read the end of `D:\mysql-server\mysqld.err`. |
| The start window closes with an error | It stays open on errors and shows the reason; the last lines usually say which step failed (build, migrations, MySQL). |
| You changed the code and want to be sure it is rebuilt | `.\scripts\start.ps1 -Rebuild` |
| Stop asks for the MySQL root password | `D:\mysql-server\CREDENTIALS-local.txt` is missing or moved; the password is in your own records from the MySQL setup. |
