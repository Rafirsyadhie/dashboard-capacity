# Business rules

How the application interprets the EOS workbook, computes recommendations and handles imports. Rules marked **configurable** can be changed by an administrator in **Settings**; every change is audited and recorded as a new rules version.

## 1. Statuses and mappings

| Concept | Rule |
|---|---|
| **Original values are kept** | Summary Status, Tindak Lanjut, Critical and every other workbook value are stored exactly as written. Standard values are derived through **value mappings** (configurable). |
| **Summary Status → action status** | Mapped values: `1. In Progress`, `In Progress`, `In Progress Completion` → In progress; `2. Done`, `Done`, `Done Terminate`, `Completed` → Completed; `3. Pending`, `Pending` → Pending; `4. On Hold`, `On Hold` → On hold; `Not Started` → Not started. A **blank** status is treated as Not started. Any other value (e.g. `#N/A`) becomes **Unmapped** and is flagged until a mapping is added — the system never guesses. |
| **Tindak Lanjut → mitigation** | Upgrade (incl. `Upgrade Create New Server`, `Upgrade In Place`), Manage / Extend, Terminate. Blank = Undecided. Unknown text falls back to its leading keyword (Upgrade…, Terminate…/Decom…, Manage…/Extend…), otherwise Undecided. |
| **Critical → criticality level** | `Critical` → High, `Moderate` → Medium, `Non Critical` → Low; other values → Unknown. |
| **Display status (derived, never stored)** | Completed → *Completed*. Otherwise, target date passed → *Overdue*. Otherwise, no decision, no target date, an unmapped status or "Tidak ada kejelasan = Ya" → *Requires attention*. Otherwise the stored status. A passed date **never** changes a stored status and nothing is auto-completed. |
| **Ya/Tidak decision flags** | `Ya/Yes/Y/True` = yes, `Tidak/No/N/False` = no; anything else (including the `0` seen in the workbook) = unknown. |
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
3. No decision → **ask for a decision** (upgrade vs. extend/manage vs. terminate). The engine never assumes an upgrade; it only mentions the path the Ya/Tidak decision flags point to.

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
| ESU / approved exception recorded | −10 |

**Priority** (configurable cut-offs): Critical ≥ 70, High ≥ 45, Medium ≥ 25, otherwise Low. Completed follow-ups are always Low. "Need immediate attention" on the dashboard = open records with Critical or High priority.

### Risk if no action is taken

Two lists are always kept apart:

- **General risks** per category (OS: security updates, vulnerabilities, compatibility, audit; DB: vendor support, patches, compatibility, troubleshooting; HW: maintenance, spare parts, continuity, recovery time) — *not a verified finding about the specific asset*.
- **Record facts** — statements derived only from recorded data (EOS passed, criticality, production, no decision, overdue, target after EOS, waiting for a project, escalation trigger, ESU recorded, unmapped status).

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
- **Blank or unreadable cells keep existing values** on update unless "blank cells clear existing values" is switched on.
- The commit runs in one database transaction: if anything fails, nothing is saved. Every row's outcome and every message are stored and downloadable.
- Normalised IP is derived from the original only when unambiguous (e.g. Excel turned `10.120.160.137` into `10,120,160,137`).

## 5. Open questions for the business

These were not invented; the application preserves the data and behaves neutrally until they are confirmed. Status as of 2026-11-21: questions 1–5 and 7–9 are **still open** (the project owner does not know the answers yet and will ask the team); question 6 is **decided**.

| # | Question | Current handling |
|---|---|---|
| 1 | What does **Q Penyelesaian** mean? (Values like `26-Q4` appear to match the Timeline quarter.) | Stored as text, displayed, not used in any logic. |
| 2 | **EOS_EOS** values look like quarter labels (`27-Q1`). Is that the column's intended meaning? | Stored as text. The EOS quarter used for grouping is derived from the EOS date. |
| 3 | What is the "M" in **Cek OS M vs Jan26**? | Stored as text (`Sama`/`Beda`). |
| 4 | Purpose of **LKTI OJK** and **XX**? | Stored as text. |
| 5 | The Ya/Tidak flag columns show `0` in the screenshots. Do they hold `Ya`/`Tidak` in other rows, or formula results? | `0` is treated as unknown. If `1`/`0` are meaningful, add the rule in `domain/normalize.ts → parseFlag`. |
| 6 | Content of the **hidden DB and HW columns** (DB: A–C, E, H, K–N, Q–U, X–AC, AG–AH; HW: A–B, D, F, H, J, T–Y, AC–AD, AG–AH). | **Decided 2026-11-21: leave as is.** They are not mapped to fields; whatever they contain is still preserved as original source values on import. |
| 7 | Which date is authoritative for OS — **EOS_EOES** (used) or EOSActionTargetDate? And for HW, the exact header (`EOSEOES_W…`)? | EOS_EOES / the HW EOS date column are mapped to the EOS date; the import wizard lets the user choose. The HW table and template use the header `EOSEOES_WIB` (partly hidden behind the filter button in the screenshot). |
| 8 | Official **lead times and windows** per category and criticality. | Configurable placeholders (section 2). |
| 9 | Should **"In Progress Completion"** count as an escalation? It appears in the Escalation Trigger column. | Any non-empty Escalation Trigger counts as escalated in Follow-up Management. |
