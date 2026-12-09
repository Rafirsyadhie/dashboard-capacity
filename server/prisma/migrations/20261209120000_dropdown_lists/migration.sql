-- Dropdown lists for Status and Tindak Lanjut, EOS and Patching (Settings → Dropdown lists, 2026-12-09).
-- Replaces the ACTION_STATUS and MITIGATION_TYPE value mappings (their rows are kept but no longer read)
-- and the fixed Patching status words.

CREATE TABLE "dropdown_options" (
    "id" SERIAL NOT NULL,
    "list" VARCHAR(40) NOT NULL,
    "label" VARCHAR(100) NOT NULL,
    "counts_as" VARCHAR(30),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "updated_by" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dropdown_options_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "dropdown_aliases" (
    "id" SERIAL NOT NULL,
    "list" VARCHAR(40) NOT NULL,
    "value" VARCHAR(100) NOT NULL,
    "option_id" INTEGER,
    "updated_by" INTEGER,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dropdown_aliases_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "dropdown_options_list_label_key" ON "dropdown_options"("list", "label");
CREATE UNIQUE INDEX "dropdown_aliases_list_value_key" ON "dropdown_aliases"("list", "value");
CREATE INDEX "dropdown_aliases_option_id_idx" ON "dropdown_aliases"("option_id");

ALTER TABLE "dropdown_aliases" ADD CONSTRAINT "dropdown_aliases_option_id_fkey" FOREIGN KEY ("option_id") REFERENCES "dropdown_options"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The starting choices (the same as DEFAULT_DROPDOWNS in server/src/domain/dropdowns.js).
INSERT INTO "dropdown_options" ("list", "label", "counts_as", "sort_order", "updated_at") VALUES
    ('EOS_STATUS', 'Not Started', 'NOT_STARTED', 1, CURRENT_TIMESTAMP),
    ('EOS_STATUS', 'In Progress', 'IN_PROGRESS', 2, CURRENT_TIMESTAMP),
    ('EOS_STATUS', 'Pending', 'PENDING', 3, CURRENT_TIMESTAMP),
    ('EOS_STATUS', 'On Hold', 'ON_HOLD', 4, CURRENT_TIMESTAMP),
    ('EOS_STATUS', 'Done', 'COMPLETED', 5, CURRENT_TIMESTAMP),
    ('EOS_TINDAK_LANJUT', 'Upgrade', 'UPGRADE', 1, CURRENT_TIMESTAMP),
    ('EOS_TINDAK_LANJUT', 'Terminate', 'TERMINATE', 2, CURRENT_TIMESTAMP),
    ('EOS_TINDAK_LANJUT', 'Manage', 'MANAGE', 3, CURRENT_TIMESTAMP),
    ('PATCHING_STATUS', 'Not Started', 'NOT_STARTED', 1, CURRENT_TIMESTAMP),
    ('PATCHING_STATUS', 'In Progress', 'IN_PROGRESS', 2, CURRENT_TIMESTAMP),
    ('PATCHING_STATUS', 'Done', 'COMPLETED', 3, CURRENT_TIMESTAMP),
    ('PATCHING_TINDAK_LANJUT', 'Assessment', NULL, 1, CURRENT_TIMESTAMP),
    ('PATCHING_TINDAK_LANJUT', 'Patch', NULL, 2, CURRENT_TIMESTAMP),
    ('PATCHING_TINDAK_LANJUT', 'Terminate', NULL, 3, CURRENT_TIMESTAMP),
    ('PATCHING_TINDAK_LANJUT', 'Upgrade', NULL, 4, CURRENT_TIMESTAMP);

-- "Also read as": the wording the value mappings and the fixed Patching words accepted, so every
-- value read today keeps the same meaning. A mapping to Undecided becomes "read as blank".
WITH candidates AS (
    SELECT CASE vm."mapping_type" WHEN 'ACTION_STATUS' THEN 'EOS_STATUS' ELSE 'EOS_TINDAK_LANJUT' END AS list,
           BTRIM(REGEXP_REPLACE(vm."source_value", '\s+', ' ', 'g')) AS value,
           vm."standard_value" AS standard
    FROM "value_mappings" vm
    WHERE vm."mapping_type" IN ('ACTION_STATUS', 'MITIGATION_TYPE') AND vm."standard_value" <> 'UNMAPPED'
    UNION ALL
    SELECT 'PATCHING_STATUS', 'Not Done', 'IN_PROGRESS'
    UNION ALL
    SELECT 'PATCHING_STATUS', 'Completed', 'COMPLETED'
    UNION ALL
    -- Tindak Lanjut wording the old keyword rule read (Upgrade…, Terminate… / Decom…, Manage… / Extend…).
    SELECT DISTINCT 'EOS_TINDAK_LANJUT', BTRIM(REGEXP_REPLACE(a."tindak_lanjut_raw", '\s+', ' ', 'g')),
           CASE WHEN a."tindak_lanjut_raw" ~* '^\s*upgrade\y' THEN 'UPGRADE'
                WHEN a."tindak_lanjut_raw" ~* '^\s*(terminate|decom)' THEN 'TERMINATE'
                ELSE 'MANAGE' END
    FROM "eos_actions" a
    WHERE a."tindak_lanjut_raw" ~* '^\s*(upgrade\y|terminate|decom|manage|extend)'
), picked AS (
    SELECT DISTINCT ON (c.list, LOWER(c.value)) c.list, c.value, c.standard
    FROM candidates c
    WHERE c.value <> ''
      AND NOT EXISTS (SELECT 1 FROM "dropdown_options" o WHERE o."list" = c.list AND LOWER(o."label") = LOWER(c.value))
    ORDER BY c.list, LOWER(c.value), c.value
)
INSERT INTO "dropdown_aliases" ("list", "value", "option_id", "updated_at")
SELECT p.list, LEFT(p.value, 100),
       (SELECT o."id" FROM "dropdown_options" o WHERE o."list" = p.list AND o."counts_as" = p.standard ORDER BY o."sort_order" LIMIT 1),
       CURRENT_TIMESTAMP
FROM picked p
WHERE p.standard = 'UNDECIDED'
   OR EXISTS (SELECT 1 FROM "dropdown_options" o WHERE o."list" = p.list AND o."counts_as" = p.standard);

-- Rows show the choice's name from now on ("2. Done" → Done); the original cell stays in the source
-- values. The counted status and mitigation path do not change.
UPDATE "eos_actions" a SET "source_status" = m.label
FROM (
    SELECT LOWER(o."label") AS k, o."label" AS label FROM "dropdown_options" o WHERE o."list" = 'EOS_STATUS'
    UNION
    SELECT LOWER(al."value"), o."label" FROM "dropdown_aliases" al JOIN "dropdown_options" o ON o."id" = al."option_id" WHERE al."list" = 'EOS_STATUS'
) m
WHERE LOWER(BTRIM(REGEXP_REPLACE(a."source_status", '\s+', ' ', 'g'))) = m.k AND a."source_status" <> m.label;

UPDATE "eos_actions" a SET "tindak_lanjut_raw" = m.label
FROM (
    SELECT LOWER(o."label") AS k, o."label" AS label FROM "dropdown_options" o WHERE o."list" = 'EOS_TINDAK_LANJUT'
    UNION
    SELECT LOWER(al."value"), o."label" FROM "dropdown_aliases" al JOIN "dropdown_options" o ON o."id" = al."option_id" WHERE al."list" = 'EOS_TINDAK_LANJUT'
) m
WHERE LOWER(BTRIM(REGEXP_REPLACE(a."tindak_lanjut_raw", '\s+', ' ', 'g'))) = m.k AND a."tindak_lanjut_raw" <> m.label;

UPDATE "eos_actions" a SET "tindak_lanjut_raw" = NULL
FROM "dropdown_aliases" al
WHERE al."list" = 'EOS_TINDAK_LANJUT' AND al."option_id" IS NULL
  AND LOWER(BTRIM(REGEXP_REPLACE(a."tindak_lanjut_raw", '\s+', ' ', 'g'))) = LOWER(al."value");

UPDATE "patching_items" p SET "status" = m.label
FROM (
    SELECT LOWER(o."label") AS k, o."label" AS label FROM "dropdown_options" o WHERE o."list" = 'PATCHING_STATUS'
    UNION
    SELECT LOWER(al."value"), o."label" FROM "dropdown_aliases" al JOIN "dropdown_options" o ON o."id" = al."option_id" WHERE al."list" = 'PATCHING_STATUS'
) m
WHERE LOWER(BTRIM(REGEXP_REPLACE(p."status", '\s+', ' ', 'g'))) = m.k AND p."status" <> m.label;

UPDATE "patching_items" p SET "tindak_lanjut" = o."label"
FROM "dropdown_options" o
WHERE o."list" = 'PATCHING_TINDAK_LANJUT'
  AND LOWER(BTRIM(REGEXP_REPLACE(p."tindak_lanjut", '\s+', ' ', 'g'))) = LOWER(o."label") AND p."tindak_lanjut" <> o."label";
