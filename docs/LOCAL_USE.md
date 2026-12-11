# Daily use on this laptop

The application runs locally: PostgreSQL as a Windows service (`postgresql-x64-19`, port 5432) and the app on **http://localhost:4000**. The app listens on `127.0.0.1` only, so it is not reachable from other computers. That changes when `server/.env` names a certificate (`TLS_CERT_FILE`, then the app opens to the network unless `HOST=127.0.0.1`) or sets `HOST=0.0.0.0`; see [DEPLOYMENT.md](DEPLOYMENT.md) §4b.

First time only (after installing PostgreSQL): run `npm run local:pg-setup`, then `npm run db:deploy` and `npm run db:seed`. See [SETUP.md](SETUP.md).

Double-click these files in the project folder (or run the `npm run local:*` equivalent in a terminal):

| File | npm command | What it does |
|---|---|---|
| `start-eos.cmd` | `npm run local:start` | Checks that PostgreSQL is running, rebuilds the app if the code changed, applies database migrations, makes the first backup of the day, starts the app and opens the browser. **Keep the window open** while you use the app. |
| `stop-eos.cmd` | `npm run local:stop` | Stops the app. PostgreSQL keeps running (it is a Windows service). Closing the start window or pressing Ctrl+C there also stops the app. |
| `backup-eos.cmd` | `npm run local:backup` | Makes a backup now. |
| — | `npm run local:clear-data` | Empties the EOS data before loading the real workbook (see below). The same, per module and per EOS category, is in the app under **Settings → Empty data**. |
| — | `npm run local:restore -- -File <backup>` | Restores a backup. |

PostgreSQL starts with Windows by itself. If it is not running, `start-eos.cmd` tries to start it and otherwise tells you to start the service `postgresql-x64-19` in *Services* (services.msc).

## Before the first real import: clear the demo data

The database currently holds fictional demo data. Empty it in the app or with the script.

**In the app (administrators):** **Settings → Empty data**. Tick what to empty: EOS Operating System, EOS DB and EOS Hardware one by one (or all three with the EOS box), Inventory Operating System, DB and Hardware the same way (or all three with the Inventory box), Patching. Each shows how much data it holds. Click **Empty selected data…**, check the list, enter your own password and click **Delete**; a second window then asks you to tick every item of a checklist before **Back up and empty** works. The app backs the database up first (same folder as below, label `pre-clear`) and removes nothing if the backup fails; the toast shows the backup file. An EOS category removes its records with their follow-up, notes and recommendations, and its import and report history; EOS Hardware also removes the preloaded entries of the model EOS reference. Assets and applications go once no record of any category uses them. Inventory follows its pages (since 2026-12-09): Operating System lists every server, so it removes every inventory row; DB removes the rows of the Inventory DB page and Hardware those of the Inventory Hardware page (a row on both pages goes when either is ticked). Inventory removes the inventory rows (Operating System, which removes every row, also removes the CMDB import history); Patching removes the findings with their notes, the Patching import history and the Patching report history. The filtered-export history goes only when everything is emptied.

**With the script:** run once:

```powershell
npm run local:clear-data
```

It shows what will be removed, asks you to type `DELETE`, **backs the database up first**, then removes every EOS record, every inventory row and every patching finding together with the import and report history, and the demo entries of the hardware model reference. Users, roles, recommendation settings, value and column mappings and the audit log are kept; the audit log records the clearing.

Then import each sheet from its own page: **EOS Operating System → Import**, **EOS DB → Import**, **EOS Hardware → Import**, the inventory (CMDB) file from **Inventory → Import CMDB**, and the patching sheet from **Monitoring → Patching → Import**. Past imports are under **Import history** (button on the EOS and Patching pages): from an EOS page it lists the EOS sheets (a tab each, and All), from Patching the Patching imports; the CMDB imports are listed on the Import CMDB page. The dashboard shows "No EOS records yet" until the first import.

After the inventory and EOS Hardware imports, open **EOS Hardware → Model EOS reference**: it lists the models of the physical inventory servers that have an EOS Hardware record, with the EOS date from those records. Click a model to see its page and use **Edit information** for its generation, first available, sales status, end of sale and replacement. **Inventory → Hardware → Model EOS reference** lists every model of the physical servers, also those without an EOS Hardware record; there an **EOS date (reference)** can be typed for a model, used only for its servers without a record. See [BUSINESS_RULES.md §9](BUSINESS_RULES.md#9-hardware-model-eos-one-row-per-hardware-model).

> Run it again later only if you deliberately want to start over: it removes real imported data too (a backup is still made first). `npm run db:seed -- --fresh` refuses to run once imported or hand-entered records exist, so demo data cannot overwrite real data by accident.

Also replace the demo accounts: create real accounts in **User Management**, delete (or deactivate) `cm.rina`, `cm.bayu`, `viewer.ops`, `viewer.audit`, `viewer.patch`, `viewer.secops` and `viewer.apps`, and change the `admin` password (your name at the bottom-left → **Change password**).

## Backups

- Location: `D:\eos-backups` (or set the `EOS_BACKUP_DIR` environment variable). The newest 30 files are kept.
- Automatic: the first start of each day makes a `-daily` backup. Clearing data and restoring make `-pre-clear` / `-pre-restore` backups first.
- Each file is a complete SQL dump (`pg_dump`) of the `eos_monitoring` database and can also be opened in DBeaver.
- Backups made before 2026-12-02 come from the MySQL version of the app. They stay in the folder (never removed automatically) but cannot be restored into PostgreSQL.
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
| "PostgreSQL is not running" | Start the service `postgresql-x64-19` in *Services* (services.msc), then run `start-eos.cmd` again. If Odoo's PostgreSQL (`PostgreSQL_For_Odoo`) is running, it holds port 5432: stop it first. |
| The start window closes with an error | It stays open on errors and shows the reason; the last lines usually say which step failed (build, migrations, PostgreSQL). |
| You changed the code and want to be sure it is rebuilt | `.\scripts\start.ps1 -Rebuild` |
| `password authentication failed for user "eos_app"` | Run `npm run local:pg-setup` again: it sets a new password and updates `server\.env`. |
