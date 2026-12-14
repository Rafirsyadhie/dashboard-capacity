# Data model and ERD

Database: **PostgreSQL** (MySQL 8.4 until 2026-12-01), database `eos_monitoring`, schema `public`, encoding UTF-8, session time zone UTC. Text comparisons are case-sensitive in PostgreSQL; the app ignores case where the old MySQL collation did (searches, user names, teams, applications, value mappings; see [SETUP.md](SETUP.md#notes-for-developers)).
Schema source of truth: [`server/prisma/schema.prisma`](../server/prisma/schema.prisma); SQL migrations in [`server/prisma/migrations`](../server/prisma/migrations); consolidated SQL in [`database/02_schema.sql`](../database/02_schema.sql).
Column-by-column mapping from the workbook: [DATA_DICTIONARY.md](DATA_DICTIONARY.md).

> An EOS record describes the support lifecycle of an asset that already exists. The **inventory** (`inventory_items`, added 2026-11-21) is a separate list of servers taken from the inventory sheet; it is linked to EOS records only at query time, by IP address (see [BUSINESS_RULES.md §6](BUSINESS_RULES.md#6-inventory)). **Patching** findings (`patching_items`, added 2026-11-24) are another separate list, from the vulnerability assessment sheet: one row per IP Address + Plugin Name, not linked to the inventory or the EOS records (see [BUSINESS_RULES.md §7](BUSINESS_RULES.md#7-patching-vulnerability-assessment)). There are no stock, purchase or transaction tables.

## How the workbook was analysed

The source is one workbook with the sheets `OS-Isi Disini`, `DB-Isi Disini` and `HW-Isi Disini` (plus `Follow up`, `Monitoring`, `Detail2` and others that are reports, not source data). Only screenshots were available during design, so:

* Headers were taken from the screenshots and the project brief. Where they differ, the import wizard lets the user map the real header, and the choice is saved in `source_column_mappings` (`__skip` = Don't import, empty = kept as an original value only).
* Since 2026-12-10 the EOS sheets, Patching and Inventory share the import tables: `import_batches.category` and `source_column_mappings.category` are an `ImportKind` (OS, DB, HW, PATCHING, INVENTORY), and `import_row_results` links each row outcome to its EOS record, finding (`patching_item_id`) or inventory row (`inventory_item_id`), cleared when that is deleted.
* The OS sheet shows columns that are not in the brief: **Lokasi Server**, **Jenis Jaringan** and six Ya/Tidak decision columns between *Timeline* and *Remark* (*Ada ESU/Eksepsi?*, *Terminate?*, *Menunggu Proyek?*, *Upgrade?*, *Manage?*, *Tidak ada kejelasan?*). Those decision columns, *OS Januari '26*, *Cek OS M vs Jan26*, *LKTI OJK* and *XX* are notes for the people filling in the sheet, not data: they are not modelled, and the import skips them (`isWorkbookNoteHeader` in `server/src/domain/fields.js`).
* The monitoring tables, filtered exports and import templates show each sheet's **visible columns in the workbook's order and with its header text** (OS 31 columns: A–AO without the note columns, with *Name* shown as Fullname + Hostname and one IP Address; DB 13, Hardware 19), defined once in [`server/src/domain/sheet-layout.js`](../server/src/domain/sheet-layout.js). An exported sheet can be imported again unchanged (covered by `server/test/layout.test.js`). Two columns computed by the app (Priority, Action status) follow the workbook columns, marked "app".
* Hidden columns that could not be read (e.g. DB columns A–C, K–N, Q–U) are not guessed. Whatever they contain is preserved in `eos_record_source_values` on import and can be mapped later.

## Entity-relationship diagram

```mermaid
erDiagram
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : ""
    roles ||--o{ users : has
    teams ||--o{ users : has
    users ||--o{ user_sessions : opens

    infrastructure_assets ||--o{ eos_records : "has EOS records"
    applications ||--o{ eos_records : supports
    eos_records ||--o| os_details : "OS columns"
    eos_records ||--o| database_details : "DB columns"
    eos_records ||--o{ eos_actions : "follow-up"
    eos_actions ||--o{ eos_action_history : "field history"
    eos_records ||--o| eos_recommendations : "engine output"
    eos_records ||--o{ eos_record_source_values : "original cells"
    eos_records ||--o{ eos_record_notes : notes
    eos_record_notes ||--o{ eos_record_note_images : images
    inventory_items ||--o{ inventory_source_values : "original cells"
    inventory_items }o..o{ infrastructure_assets : "same IP (lookup, no FK)"
    patching_items ||--o{ patching_source_values : "original cells"
    patching_items ||--o{ patching_item_notes : notes
    patching_item_notes ||--o{ patching_item_note_images : images
    hardware_model_eos |o..o{ eos_records : "same model (HW, lookup, no FK)"

    import_batches ||--o{ import_column_mappings : "mapping used"
    import_batches ||--o{ import_logs : "validation messages"
    import_batches ||--o{ import_row_results : "row outcomes"
    import_batches ||--o{ eos_records : "created / last updated"
    import_row_results }o--o| patching_items : "finding (Patching import)"
    import_row_results }o--o| inventory_items : "row (Inventory import)"
    users ||--o{ import_batches : imports
    users ||--o{ report_history : generates
    users ||--o{ audit_logs : performs
    audit_logs ||--o{ audit_log_changes : "old/new values"

    infrastructure_assets {
        int id PK
        varchar asset_name
        varchar ip_address "original text"
        varchar ip_address_normalized
        varchar identity_key
    }
    eos_records {
        int id PK
        enum category "OS | DB | HW"
        int asset_id FK
        int application_id FK
        varchar record_key "duplicate detection"
        varchar criticality
        varchar support_group
        varchar pic
        date eos_date
        smallint eos_year "derived"
        tinyint eos_quarter "derived"
        varchar tahun_eos "source label"
        varchar kategori_nota_tahun
        varchar eos_near_status
        enum origin "IMPORT | MANUAL | SEED"
    }
    eos_actions {
        int id PK
        int eos_record_id FK
        bool is_primary
        enum mitigation_type
        varchar tindak_lanjut_raw
        date target_date "Timeline"
        enum status "standard"
        varchar source_status "Summary Status"
        varchar escalation_trigger
    }
    eos_recommendations {
        int eos_record_id PK
        enum priority
        enum phase
        enum recommended_action
        date suggested_start_date
        date recommended_target_date
        text reasons
        int rules_version
    }
    inventory_items {
        int id PK
        varchar ip_address "IP Address (original)"
        varchar ip_address_normalized
        varchar hostname
        varchar server_function "Function"
        varchar operating_system
        date eos_os_date "EOS OS Date"
        varchar is_virtual "Virtual | Physic"
        varchar database_type
        varchar database_version "Version"
        varchar identity_key "IP + hostname + DB type"
        enum origin "IMPORT | MANUAL | SEED"
    }
    patching_items {
        int id PK
        varchar ip_address "IP (original)"
        varchar ip_address_normalized
        varchar app_name "App Name"
        varchar plugin_name "Plugin Name"
        varchar group_name "Group"
        datetime first_seen "First Seen"
        int aging_days "Aging Days (as written)"
        text cve "CVE"
        varchar exploit_available "Exploit Available"
        int sla_ciso "always 180, automatic"
        varchar vuln_status "Vuln Status"
        varchar tindak_lanjut "Tindak Lanjut"
        date timeline
        varchar identity_key "IP + Plugin Name"
        enum origin "IMPORT | MANUAL | SEED"
    }
    hardware_model_eos {
        int id PK
        varchar vendor
        varchar model
        varchar model_key UK "normalised model"
        varchar category
        varchar generation
        date first_available
        varchar sales_status
        date end_of_sale
        varchar replacement
        varchar notes
        enum origin "IMPORT | MANUAL | SEED"
    }
```

Configuration tables (no foreign keys to records): `recommendation_thresholds`, `value_mappings` (Criticality only since 2026-12-09), `dropdown_options` + `dropdown_aliases` (the Status and Tindak Lanjut dropdown lists, EOS and Patching; an alias with no option is read as blank), `source_column_mappings`, `app_settings`.

## Key design decisions

| Decision | Reason |
|---|---|
| **One `eos_records` row per worksheet row**, with `os_details` / `database_details` for sheet-specific columns | Shared filters (application, criticality, PIC, EOS year…) live on one indexed table; category-only columns stay normalised. |
| **Both IP columns are stored**: `ip_address` (original text) and `ip_address_normalized` | Some original cells were converted by Excel into numbers like `10,120,160,137`; the original is kept exactly, the normalised value is used for matching. Inventory and Patching have one IP column only: a recoverable IP is stored in its dotted form there (the original text stays in the import's source values). |
| **`infrastructure_assets` links records of one asset** only when the identity key matches exactly (name + IP, or serial + IP) | An IP alone is never treated as unique, so unrelated rows are never merged. Rows with only an IP get their own asset. |
| **Follow-up columns live on the primary `eos_actions` row** (Tindak Lanjut, Timeline, Remark, Escalation Trigger, Waktu Pelaporan, Summary Status) | Follow-up has its own history (`eos_action_history`) and additional actions can be added per record. |
| **Original values are always kept next to standardised ones** (`source_status` → `status`, `tindak_lanjut_raw` → `mitigation_type`, `criticality` → level) | Status and Tindak Lanjut hold a dropdown choice's name, or the text as written when it is not in the list; what a choice counts as is set in `dropdown_options`, Criticality in `value_mappings`. Each original cell stays in the source values, so nothing is lost when a list changes. |
| **"Target date missed" (code `OVERDUE`) is never stored** | It is derived from `target_date < today` at query time, so a passed date never changes a stored status by itself. |
| **Images on team notes are stored in the database** (`eos_record_note_images`, `patching_item_note_images`, added 2026-12-14; the bytes in a `bytea` column with the file name, type and order) | The database backups hold them, and they go with their note, record or finding through the foreign keys, so no file on disk is left behind. A note has at most 10 images of at most 5 MB each; the API sends an image without its bytes in the lists and serves each one on its own (`/records/:id/note-images/:imageId`, `/patching/:id/note-images/:imageId`). Patching keeps its own table, as for the notes. |
| **Every original cell in `eos_record_source_values`** (header text + raw value) | Unknown, hidden or unmapped columns are never silently discarded. |
| **Recommendations materialised in `eos_recommendations`** with `rules_version` and `computed_at` | Priority can be filtered and aggregated in SQL; each result is traceable to the rule configuration that produced it. |
| **Inventory is its own table, linked by IP at query time** (`inventory_items`, one row per server and database type; every original cell in `inventory_source_values`) | The inventory sheet and the EOS sheets are maintained separately and do not share keys. EOS DB / EOS Hardware dates are looked up when listing (normalised IP + Application, both filled; decided 2026-12-01), so re-importing either side never breaks a link. |
| **Hardware model information in `hardware_model_eos`** (added 2026-11-26, reshaped 2026-12-10), matched on the normalised model, no foreign key | The Hardware model EOS page lists the models of the physical inventory servers that match an EOS Hardware record (computed, not stored). Their End of Support is read from those records' `eos_date`, so the EOS date lives in one column only; the table keeps what is typed by hand per model (category, generation, first available, sales status, end of sale, replacement, notes). Until 2026-12-10 it held a saved EOS date per model that was written onto the records. Since 2026-12-11 `reference_eos_date` holds an EOS date typed per model for the Inventory reference: it fills in only physical inventory servers without an EOS Hardware record (inventory queries join it on the model key computed in SQL, `hwModelKeySql`), and no record is written. See [BUSINESS_RULES.md §9](BUSINESS_RULES.md#9-hardware-model-eos-one-row-per-hardware-model). |
| **Server-side sessions** (`user_sessions`, token hash only) and **`audit_logs` + `audit_log_changes`** | Revocable sessions; audit entries keep old/new values per field in relational form, not JSON. |

## Indexes

Frequently filtered columns are indexed: `(category, eos_date)`, `(category, eos_year, eos_quarter)`, `(category, record_key)`, `application_id`, `criticality`, `support_group`, `pic`, `server_location`, `environment`, `hardware_vendor`, `hardware_model`, `serial_number`, `kategori_nota_tahun`; on actions `(eos_record_id, is_primary)`, `status`, `target_date`, `mitigation_type`, `escalation_trigger`; on recommendations `priority`, `phase`, `is_overdue`. Text search uses `LIKE '%term%'`, which scans but stays fast at tens of thousands of rows.
