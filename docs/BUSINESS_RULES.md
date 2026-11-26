# Business rules

How the application interprets the EOS workbook, computes recommendations and handles imports. Rules marked **configurable** can be changed by an administrator in **Settings**; every change is audited and recorded as a new rules version.

## 1. Statuses and mappings

| Concept | Rule |
|---|---|
| **Original values are kept** | Summary Status, Tindak Lanjut, Critical and every other workbook value are stored exactly as written. Standard values are derived through **value mappings** (configurable). |
| **Summary Status → action status** | Mapped values: `1. In Progress`, `In Progress`, `In Progress Completion` → In progress; `2. Done`, `Done`, `Done Terminate`, `Completed` → Completed; `3. Pending`, `Pending` → Pending; `4. On Hold`, `On Hold` → On hold; `Not Started` → Not started. A **blank** status is treated as Not started. Any other value (e.g. `#N/A`) becomes **Unmapped** and is flagged until a mapping is added — the system never guesses. |
| **Tindak Lanjut → mitigation** | Upgrade (incl. `Upgrade Create New Server`, `Upgrade In Place`), Manage / Extend, Terminate. Blank = Undecided. Unknown text falls back to its leading keyword (Upgrade…, Terminate…/Decom…, Manage…/Extend…), otherwise Undecided. |
| **Critical → criticality level** | `Critical` → High, `Moderate` → Medium, `Non Critical` → Low; other values → Unknown. |
| **Display status (derived, never stored)** | Completed → *Completed*. Otherwise, target date passed → *Overdue*. Otherwise, no decision, no target date or an unmapped status → *Requires attention*. Otherwise the stored status. A passed date **never** changes a stored status and nothing is auto-completed. |
| **Quarter columns (OS sheet)** | **Q EOES** (column K) is the quarter of **EOS_EOES_OS** (column J), and **Q Penyelesaian** (column L) is the quarter of **Timeline** (column Z), both written `YY-Qn` (e.g. 12 Jan 2027 → `27-Q1`, 23 Nov 2026 → `26-Q4`). They are workbook formulas (decided 2026-11-25), so the app computes them on display and in exports from the EOS date and the primary follow-up's Timeline; empty without a date. They are not imported (their cells are kept as original values) or edited; sorting them sorts by the date they come from. |
| **OS and OS Version** (decided 2026-11-25, the project owner's supervisor) | The OS sheet's **OS_Normalized** ("Red Hat Enterprise Linux 7.9") is shown, edited, exported and templated as two columns, **OS** ("Red Hat Enterprise Linux") and **OS Version** ("7.9"), in its place (column I becomes I–J). Split rule: the version starts at the first word that begins with a digit (`RHEL` is written Red Hat Enterprise Linux), e.g. Windows Server 2012 R2 → Windows Server + 2012 R2, Ubuntu 20.04 LTS → Ubuntu + 20.04 LTS. **Import accepts both layouts**: the team's workbook with OS_Normalized (split automatically) or a file with OS + OS Version (used as they are; when both are present, OS + OS Version win and OS_Normalized is ignored). OS and OS Version can be corrected by hand; the combined value (OS + space + version) is kept for search and matching, and a re-import with the same OS_Normalized keeps the correction (a changed value is split again and recorded in the history). The same applies to the inventory's OperatingSystem (§6). |
| **Workbook note columns** | The six Ya/Tidak decision columns (*Ada ESU/Eksepsi?*, *Terminate?*, *Menunggu Proyek?*, *Upgrade?*, *Manage?*, *Tidak ada kejelasan?*), *OS Januari '26*, *Cek OS M vs Jan26*, *LKTI OJK* and *XX* are notes for the people filling in the sheet, not data (decided 2026-11-24). The import skips them: they are not stored, shown, exported or used in any rule. |
| **Deleting a record** | Administrator and Capacity Management only, after a confirmation. The record goes together with its follow-up actions and their history, notes, snapshots, recommendation and original cells; an asset left without records is removed too. The audit log keeps every field value of the deleted record. A later import that contains the same row adds it again. |
| **Manual edits vs. re-import** | A status changed in the app is kept on re-import as long as the workbook's Summary Status is unchanged; if the workbook value changes, the workbook wins and the change is recorded in the history. |

## 2. Recommendation engine

Deterministic: the same record, configuration and date always produce the same result. Results are stored in `eos_recommendations` with the rules version and computation time, recomputed when a record or its follow-up changes, when rules or mappings change, and once per day (days-to-EOS move).

### Phases (configurable windows, months before EOS)

| Category | Immediate | Medium-term | Long-term | Start lead time | Extra lead if critical | Completion buffer |
|---|---|---|---|---|---|---|
| OS | ≤ 6 | ≤ 12 | ≤ 24 | 12 months | +3 | 30 days |
| DB | ≤ 6 | ≤ 12 | ≤ 24 | 9 months | +3 | 30 days |
| HW | ≤ 9 | ≤ 18 | ≤ 36 | 12 months | +6 | 60 days |

Beyond the long-term window = *Monitor*. EOS passed = *EOS reached*. These defaults are **placeholders for the team to adjust, not company policy.**

- **Suggested action start** = EOS date − lead time (lead time + extra for High criticality).
- **Recommended completion target** = EOS date − completion buffer, or the recorded target date if earlier. When EOS has passed: the recorded target date if it is still in the future, otherwise "as soon as possible".

### Recommended action

1. Completed follow-up → verify completion evidence.
2. A decision is recorded (Tindak Lanjut) → continue that path, with category-specific steps (upgrade: compatibility testing / data migration / procurement; manage: ESU or exception eligibility, cost, validity; terminate: dependencies, data retention, decommission).
3. No decision → **ask for a decision** (upgrade vs. extend/manage vs. terminate). The engine never assumes an upgrade.

### Priority score (points, capped 0–100)

| Rule | Points |
|---|---|
| EOS passed / immediate / medium-term / long-term / monitor | 50 / 35 / 20 / 10 / 0 |
| EOS date missing | 15 |
| Criticality High / Medium / Low / unknown | 20 / 10 / 0 / 5 |
| Production system environment | 5 |
| No decision (EOS passed, immediate, medium-term or no date / further away) | 15 / 5 |
| Decision but no target date | 5 |
| Target date passed (overdue) | 15 |
| Target date after the EOS date | 10 |
| Suggested start passed and work not started | 10 |
| Status not mapped | 5 |

**Priority** (configurable cut-offs): Critical ≥ 70, High ≥ 45, Medium ≥ 25, otherwise Low. Completed follow-ups are always Low. "Need immediate attention" on the dashboard = open records with Critical or High priority.

### Risk if no action is taken

Two lists are always kept apart:

- **General risks** per category (OS: security updates, vulnerabilities, compatibility, audit; DB: vendor support, patches, compatibility, troubleshooting; HW: maintenance, spare parts, continuity, recovery time) — *not a verified finding about the specific asset*.
- **Record facts** — statements derived only from recorded data (EOS passed, criticality, production, no decision, overdue, target after EOS, escalation trigger, unmapped status).

## 3. Matching records and assets

| Purpose | Key |
|---|---|
| **Duplicate detection (record key)** | OS: name + IP · DB: name + IP + DB name · HW: serial + name + IP. The IP part is the normalised IP, or the original text when no normalised value exists. |
| **Asset identity (linking records of one asset)** | name + IP when a name exists, otherwise serial + IP. Rows with only an IP get their own asset. |
| **An IP alone is never an identity.** | Two rows that share only an IP are never merged. |
| **Related records** | The record page lists records of the same asset and, separately labelled, records with the same normalised IP. |

## 4. Import rules

- Any column that is not mapped to a field is still stored as an original source value; hidden columns and sheets are read like any other.
- Headers are recognised by name and known aliases; the second `IP_Address` column is the normalised IP; long question headers are recognised by their opening words; `… per DDMMYY` headers are dated snapshots (`170626` = 17 June 2026). Mapping choices can be saved per category.
- Every row is validated before anything is written: missing identifier (error, row not imported), invalid or missing EOS date, invalid IP, Excel error values (`#N/A`), unmapped status, unknown Tindak Lanjut, values too long, duplicates within the file (first occurrence wins).
- Strategies: **add new and update existing**, **add new only**, or **review each update** (per-row decisions). Rows matching several existing records are skipped unless the reviewer chooses to insert them as new.
- **Blank or unreadable cells always keep existing values** on update. To clear a value, edit the record.
- The commit runs in one database transaction: if anything fails, nothing is saved. Every row's outcome and every message are stored and downloadable.
- Normalised IP is derived from the original only when unambiguous (e.g. Excel turned `10.120.160.137` into `10,120,160,137`).

## 5. Open questions for the business

These were not invented; the application preserves the data and behaves neutrally until they are confirmed. Status as of 2026-11-25: questions 8 and 9 are **still open** (1, 2, 7, 10 and 11 were decided 2026-11-25); questions 12–15 were added 2026-11-24 with Patching: 12 and 13 are decided, 15 is open, 14 is decided except for DAC (the project owner does not know the answers yet and will ask the team); questions 3–6 are **decided**.

| # | Question | Current handling |
|---|---|---|
| 1 | What does **Q Penyelesaian** mean? (Values like `26-Q4` appear to match the Timeline quarter.) | **Decided 2026-11-25: the quarter of Timeline (column Z)**, a workbook formula. Computed by the app, not imported (section 1). |
| 2 | **EOS_EOS** values look like quarter labels (`27-Q1`). Is that the column's intended meaning? | **Decided 2026-11-25: yes.** The column is headed **Q EOES** (column K) and is the quarter of EOS_EOES_OS, a workbook formula. Computed by the app, not imported (section 1). The OS EOS date column (J) is headed **EOS_EOES_OS**; `EOS_EOES` is still recognised on import. |
| 3 | What is the "M" in **Cek OS M vs Jan26**? | **Decided 2026-11-24: a workbook note, not data.** Skipped on import (section 1). |
| 4 | Purpose of **LKTI OJK** and **XX**? | **Decided 2026-11-24: workbook notes, not data.** Skipped on import, together with *OS Januari '26* (section 1). |
| 5 | The Ya/Tidak flag columns show `0` in the screenshots. Do they hold `Ya`/`Tidak` in other rows, or formula results? | **Decided 2026-11-24: the flag columns are workbook notes, not data.** Skipped on import (section 1). |
| 6 | Content of the **hidden DB and HW columns** (DB: A–C, E, H, K–N, Q–U, X–AC, AG–AH; HW: A–B, D, F, H, J, T–Y, AC–AD, AG–AH). | **Decided 2026-11-21: leave as is.** They are not mapped to fields; whatever they contain is still preserved as original source values on import. |
| 7 | Which date is authoritative for OS — **EOS_EOES_OS** (used) or EOSActionTargetDate? And for HW, the exact header (`EOSEOES_W…`)? | **HW header decided 2026-11-25: `EOS_EOES_HW`** (column N; the earlier guess `EOSEOES_WIB` is still recognised on import). **OS decided 2026-11-25: EOS_EOES_OS is the reference date** (column J) for countdowns, quarters and recommendations; EOSActionTargetDate is kept and shown for information only. |
| 8 | Official **lead times and windows** per category and criticality. | Configurable placeholders (section 2). |
| 9 | Should **"In Progress Completion"** count as an escalation? It appears in the Escalation Trigger column. | Any non-empty Escalation Trigger is listed as a record fact ("Escalation trigger recorded") on the record page. (The Escalated tab went with the Follow-up Management page, removed 2026-11-25.) |
| 10 | The inventory and the OS sheet each have an **EOS_EOES_OS** column (the same header, confirmed 2026-11-25). When the two dates differ for the same server, which one is right? | **Decided 2026-11-25: the OS sheet's date is right.** The inventory looks up the server's EOS OS record (same matching as EOS DB / Hardware, §6) and uses its EOS_EOES_OS as **EOS OS · app**; the inventory's own EOS_EOES_OS is kept and shown as written, and used only when the server has no EOS OS record. The detail page notes when the two differ. |
| 11 | Is matching inventory rows to EOS DB / Hardware records **by IP address** (plus host name) correct, or is there a better shared key? | **Decided 2026-11-25: yes, IP address + host name** (§6), now also for EOS OS. Rows without a valid IP show "—" for EOS DB and EOS Hardware. |
| 12 | Patching column **G**: is its header **Dept** (it is partly hidden behind the filter button in the screenshot: "Dep…")? | **Decided 2026-11-24: yes, shown as Department.** Shown, exported and templated as `Department`; `Dept`, `Dep` and `Departemen` are recognised on import. |
| 13 | Patching **Count Days**: is it a formula (today − Timeline, which matches 22-Oct-26 → 29), or typed in? And is **agingStatus** derived from First Seen + sla_cisa? | **Count Days decided 2026-11-25: a formula**, `=IF(ISBLANK(M),"",ABS(M-TODAY()))` with M = Timeline. The app computes it on the day (days between Timeline and today, without sign; empty when Timeline is empty or not a date) and no longer stores or imports it (§7). **agingStatus decided 2026-11-25: not a formula**, typed in the sheet with the values On Track and Overdue; stored and shown as written. The app shows its own **SLA due** (First Seen + sla_cisa days) next to it. |
| 14 | Patching **Status** and **DAC**: what does each mean, and which values can they take (Done / Not Done)? What are **Note**, **Column2** and **Column3** for? | **Decided 2026-11-24, except DAC:** Status is the status, as written. Note is a free-text note. Column2 and Column3 are not imported (their cells are kept only as original values). **DAC is still open:** stored as text, shown and filterable, not used in any logic. |
| 15 | Patching: is one finding = **ip + pluginName**? Can the same plugin appear twice for one ip (e.g. different ports)? | ip + pluginName identify a finding; a second row with the same pair in one file is reported as a duplicate and not imported. |

## 6. Inventory

Added 2026-11-21 at the project owner's request. The inventory sheet (columns A–V: IP_Address, Hostname, Klasifikasi, System Environment, Application, Function, Criticality, Group, PIC, OperatingSystem, EOS_EOES_OS, Core, RAM (GB), Total Disk, Model, Vendor Hardware, OSVendor, IsVirtual, Lokasi_Server_, Lokasi_VM_, Database Type, Version) is shown with its headers, except that its **Hostname** column, which holds the full server name, is shown as **Fullname**, followed by a short **Hostname** the app derives from it (the part before the first dot; decided 2026-11-24). Order shown, exported and templated: Fullname, Hostname, IP_Address, then the other columns (A–W). The derived Hostname is never stored and is ignored on import; a sheet that only has the original Hostname column is still read as Fullname. **OperatingSystem** is shown, edited, exported and templated as **OS** and **OS Version** (decided 2026-11-25, same split and import rules as OS_Normalized, §1); the team's sheet with the single OperatingSystem column still imports.

| Rule | Detail |
|---|---|
| **Views** (decided with the project owner) | **All** and **Server**: every row (each server runs an OS). **DB**: Function = `Database`, or Database Type filled. **Hardware**: IsVirtual = `Physic`. A physical database server appears in all of them. |
| **Columns** (decided 2026-11-22) | Every view shows the same sheet columns (Fullname, Hostname, IP_Address, then the rest), in that order; only the rows differ. The EOS dates the app looks up follow at the far right, marked "app": All → EOS OS, EOS DB, EOS Hardware, Nearest EOS; Server → EOS OS (added 2026-11-25); DB → EOS DB; Hardware → EOS Hardware. Exports use the same columns. |
| **EOS dates** | OS (decided 2026-11-25, §5 Q10): looked up from the EOS OS records, shown as "EOS OS · app"; the OS sheet's EOS_EOES_OS wins over the inventory's, which is used only when the server has no EOS OS record. DB and Hardware: looked up from the EOS DB / EOS Hardware records (decided with the project owner), shown as "EOS DB · app" and "EOS Hardware · app". All uses the **nearest** of the three. No match = "—". |
| **Matching an EOS record** | Same normalised IP address, and the same host name when both sides have one (a short name also matches its full name, e.g. `app01` and `app01.corp.example.local`). EOS OS and EOS Hardware take the earliest EOS date; EOS DB prefers a record whose DB name contains the row's Database Type (then its Version), then the earliest EOS date. The detail page lists every EOS record of the server and marks the ones used. |
| **EOS status** | Reached (before today), within 6 months, 6–12 months, 12–24 months, more than 24 months, no date. Computed on the day; never stored. |
| **One row per** | IP_Address + Hostname + Database Type. A server with two databases has two rows. Rows need an IP_Address or a Hostname. |
| **Import** | Columns are found by header (any order, common variants accepted). Every row is checked first: missing IP and Hostname (not imported), duplicates in the file (first kept), invalid dates (kept as text, not used), Excel errors, invalid IPs (kept, no EOS lookup), numbers written as `3.000` or `1,5` are read correctly. `(kosong karena bukan DB)` counts as empty. Options: add new and update existing / add new only. A blank cell always keeps the stored value (clear a value in the edit form), and an import never removes servers: delete them one at a time from the server's detail page. Saved in one transaction and recorded in the audit trail; every original cell is kept. |
| **If the Database Type changes** | A row whose IP + Hostname match exactly one existing row (and appear once in the file) updates that row even when the Database Type changed. |
| **Permissions** | Viewing uses records.view, editing records.edit, importing import.run, exporting reports.export. |

## 6a. EOS page layout

Added 2026-11-25 at the project owner's request, on behalf of their supervisor: the EOS Operating System, EOS DB and EOS Hardware pages look like the Follow-up Management page did (that page was removed on 2026-11-25 at the project owner's request; follow-ups are updated from these pages and the record page, and the dashboard's Mitigation progress cards open the tab of the same name on each category's EOS page).

| Rule | Detail |
|---|---|
| **Summary charts** (added 2026-11-25, the project owner's supervisor) | Three short charts above the tabs, for the records matching the filters (whatever the tab): **Action status** (Completed · On track · Requires attention · Overdue, count and share; a state opens its tab, again returns to All), **Priority** (Critical · High · Medium · Low; a bar toggles the Priority filter) and **Records by EOS year** (a column per year, passed years in red; a column toggles the EOS year filter). On phones only Action status is shown. |
| **Tabs** | All records · Overdue · Requires attention · **On track** · Due in 30 days · Completed — no Escalated tab (decided 2026-11-25). **On track** (added 2026-11-25) = in progress, pending, on hold or not started with the target date not passed; Completed, On track, Requires attention and Overdue cover every record once. Due in 30 days is a reminder inside On track, applied to each record's workbook follow-up with the same rules. Each tab shows its count with the other filters applied; the export and the report follow the selected tab. |
| **Compact table** (default) | Priority with the EOS date under it · Server (OS: host name, application · SystemEnvironment) or Application (DB, HW) · IP address · OS / Database / Hardware · Target date (Timeline, with how far away it is) · Status (with the workbook Summary Status) · Progress · PIC (Support Group) · Update (opens Update follow-up). No Tindak Lanjut and no Escalation column (both stay on the record page and in the Sheet layout). |
| **Sheet table** | The workbook columns in sheet order plus Priority and Action status, as before. Compact / Sheet is remembered in the browser. Export and template always use the sheet layout. |
| **Filters** | Next to the search box only Priority · Application · OS name (DB: DB technology, HW: Hardware vendor) · EOS year; every other filter is under "All filters" (2026-11-25). |
| **Dashboard: Mitigation progress** (2026-11-25) | Four number cards, Completed · On track · Requires attention · Overdue, each with its count, share of the records, a thin bar and a short meaning (the full meaning on hover). With every category shown, each card lists OS / DB / HW counts; a count opens the tab of the same name on that category's EOS page, so it matches the tab. With one category selected, the whole card opens it. The Table view shows the same counts per category. |
| **Inventory** | Unchanged (sheet layout). |

## 7. Patching (vulnerability assessment)

Added 2026-11-24 at the project owner's request, as **Monitoring → Patching** (below EOS Hardware). The patching sheet (columns A–R: ip, appname, pluginName, solution, First Seen, pic, Department, agingStatus, sla_cisa, vuln_status, priority_cisa, Tindak Lanjut, Timeline, Count Days, Status, DAC, Remark, Note) is shown, exported, templated and edited with its headers and in its order. Column G is called Dept in the sheet and shown as **Department**; the sheet's **Column2** and **Column3** are not imported (both decided 2026-11-24): a sheet that still has them imports normally, and their cells are kept only as original values on the detail page.

| Rule | Detail |
|---|---|
| **One row per** | Finding: a vulnerability (pluginName) on a host (ip). ip + pluginName identify it (case and spacing in pluginName are ignored). A row needs an ip or a pluginName. |
| **Values** | Kept as written in the sheet, including agingStatus (not recalculated, see §5 Q13). First Seen keeps its time ("Oct 29, 2026 @ 05:20:17.000"; also an Excel date); Timeline is a date ("22-Oct-26"). A cell that is not a valid date is kept as text. Long texts (solution, Remark, Note) keep their line breaks. |
| **Count Days** (decided 2026-11-25) | The sheet formula `=IF(ISBLANK(Timeline),"",ABS(Timeline-TODAY()))`, computed by the app on the day (Asia/Jakarta date) and never stored: the number of days between Timeline and today, without sign, so a Timeline in the future also counts up. Empty when Timeline is empty or not a date. Stays in its sheet position (column N); sortable. Not imported (the cell is kept only as an original value) and read-only in Edit finding. |
| **SLA due · app** | The column the app adds: calendar date of First Seen + sla_cisa days, at the far right of the table and exports. Never stored. Its **SLA status** on the day (decided 2026-11-26): **Resolved** when Status is Done/Completed **and** vuln_status is CLOSED (both: the team reports it done and the scanner confirms it; first decided as "either one", changed to "both" the same day by the project owner); otherwise **SLA passed** (SLA due before today), **due within 30 days**, **due later**, or **no SLA date** (First Seen or sla_cisa empty). So **SLA passed = SLA due before today and the finding is not both Done and CLOSED**: a finding that is Done but still OPEN, or CLOSED but not Done, still counts. Every finding has exactly one SLA status. The SLA status is used the same way by the SLA due column (a Resolved finding keeps its date, in grey, with no red dot), the "SLA due (app)" filter, the SLA due chart, the tabs and the Patching dashboard. The app does not record when a finding was closed, so it cannot tell whether a Resolved finding was closed late. |
| **Action status · app** (added 2026-11-25) | From **Status** (column O), compared without case or surrounding spaces: `Done` / `DONE` / `Completed` → Completed; `Not Done` → In progress ("not finished yet", the project owner 2026-11-25); blank → Not started; any other value → **Unmapped status** (flagged, never guessed). Shown: Completed stays Completed; otherwise a **Timeline** before today shows **Overdue** (as on the EOS records); otherwise the mapped value. vuln_status does not change the action status. Computed on the day, never stored; after SLA due at the far right of the table, the exports and the detail page; filterable and sortable (Overdue first). |
| **Priority · app** (added 2026-11-25) | A score of points, capped 0–100: SLA due passed 35 / within 30 days 20 / no SLA date 10 / later 0; priority_cisa by the level written in it — Critical or High 30, Medium 15, Low 5, anything else or blank 10 (the real sheet has only `Priority 1 (High)`, checked 2026-11-25); Tindak Lanjut blank 15; Timeline passed 15; Status unmapped 5. **Critical ≥ 70, High ≥ 45, Medium ≥ 25**, otherwise Low (the EOS default cut-offs, fixed for Patching; the EOS settings do not change them). A **Resolved** finding (Status Done **and** vuln_status CLOSED, see SLA due · app; changed 2026-11-26 from "Completed or CLOSED" at the project owner's request) scores 0 and is always Low; a finding that is Done but still OPEN, or CLOSED but not Done, is scored like any open finding so it stays visible. The points are placeholders for the team to adjust. Computed on the day from the finding's own columns only (nothing from the EOS records), never stored; filterable and sortable (score). |
| **Progress** (added 2026-11-25) | Progress (%) of the follow-up, 0–100, like the progress of an EOS follow-up. Not a sheet column (not imported): typed in **Update follow-up**. When Status becomes Done (in the app or on import) and no progress is given, it is set to **100%**; otherwise it only changes by hand. Starts at 0% (findings already Done when the column was added start at 100%). Shown in the Compact table, the Sheet layout and exports (Progress % (app)), and on the detail page. |
| **Summary charts** (added 2026-11-25) | Three short charts above the tabs, like the EOS pages, for the findings matching the filters (whatever the tab): **Action status** (the tabs Overdue · SLA passed · Not started · Completed with their counts, each as a bar where a full bar = every finding; no stacked bar or percentages, since these groups overlap), **Priority** (Critical · High · Medium · Low) and **SLA due** (SLA passed · Within 30 days · Later · No SLA date · Resolved, see SLA due · app). An Action status row opens its tab (again returns to All) and the charts stay whole, like Action status on the EOS pages; Priority and SLA due rows toggle their filter. They count every finding; since 2026-11-26 Resolved findings (Done and CLOSED) have their own SLA row, so SLA passed in the chart equals the SLA passed tab. On phones only Action status is shown. |
| **Tabs** (2026-11-25, replace the summary tiles) | All findings · Overdue (action status) · SLA passed · Due in 30 days (SLA due within 30 days) · Not started · Completed. SLA passed and Due in 30 days follow the SLA status, so they leave out only Resolved findings (Status Done and vuln_status CLOSED, 2026-11-26). **Completed stays the action status Completed (Status Done)** and is not renamed to Resolved (decided 2026-11-26): a finding that is Done but still OPEN is in Completed and, once its SLA due has passed, also in SLA passed. Each tab shows its count with the other filters applied; the export follows the selected tab. |
| **Table layout** (2026-11-25) | **Compact** (default), laid out like the EOS pages: Priority · Finding (pluginName, appname) · IP address · SLA due · Tindak Lanjut (Timeline) · Action status (Status · DAC) · Progress · PIC (Department) · Update (opens Update follow-up). **Sheet** shows columns A–R plus the app columns, as before. The choice is remembered in the browser and shared with the EOS pages. Sorted by Priority (highest first) by default. Filters next to the search box: Priority · appname · Tindak Lanjut · Department; the rest are under "All filters". |
| **Update follow-up** (added 2026-11-25) | Works like "Update follow-up" on an EOS record: same button (after Edit finding and Delete), same permission (**actions.edit**), a dialog laid out like the EOS one, with an optional **change note** kept with the history entry (a note alone is recorded too), and the history shown as "Monitoring history" (no separate follow-up card: the tiles and the sheet panel already show the values; removed 2026-11-25 at the project owner's request). It changes only **pic, Tindak Lanjut, Timeline, Status, DAC, Remark and Note** (decided 2026-11-25: pic yes, Department no), **vuln_status** (added 2026-11-26 at the project owner's request, so a finding can be marked CLOSED here) plus **Progress**. The other scanner columns are not in it; they stay editable through Edit finding. Count Days is computed. Recorded in the audit trail as `PATCHING_FOLLOW_UP`. Status and DAC are stored as written (DAC §5 Q14); the Action status · app above is derived from Status.  |
| **Patching dashboard** (added 2026-11-26) | A dashboard of its own, **Overview → Patching dashboard** (`/dashboard/patching`), separate from the EOS dashboard (Overview → EOS dashboard), because Patching is not linked to the EOS records and is measured differently. Permission **dashboard.view**. It uses the Patching filters (the four next to the search box plus All filters) and the same rules as the Patching page: **key figures** (findings and hosts, open vs Resolved, SLA passed, due within 30 days, Overdue follow-ups, Critical or High priority still open, Not started, Resolved), two notices, each listing the findings: **Status Done but vuln_status not CLOSED** (still counted against the SLA; the fix may not have worked or the host needs a rescan) and **vuln_status CLOSED but Status not Done** (still counted against the SLA; update the Status), charts by SLA status, action status and priority, SLA due dates over the next 12 months with the findings longest past SLA and the next to fall due, new findings per month (First Seen), and findings by Tindak Lanjut, Department, vuln_status, priority_cisa, application and vulnerability (open vs Resolved). Selecting a bar opens the Patching page with that filter. Key figures are information only, as on the EOS dashboard. |
| **Links** | **Not linked to the inventory or the EOS records** (decided 2026-11-24). The detail page lists only the other findings of the same ip (by normalised IP). |
| **Import** | Same as the inventory (§6): columns found by header (any order, variants accepted), every row checked first, duplicates in the file (first kept), invalid dates / numbers / IPs and Excel errors reported, add new and update existing / add new only. A blank cell keeps the stored value, and an import never removes findings (delete them from the detail page). One transaction, audited, every original cell kept. |
| **Permissions** | Viewing uses records.view, editing records.edit, importing import.run, exporting reports.export. |
