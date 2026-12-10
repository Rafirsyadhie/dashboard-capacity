-- Summary Status, team rule of 2026-12-10, for EOS and Patching:
--   * the Status choices are In Progress and Done; a blank Status means Not started;
--   * Done follows the Tindak Lanjut: rows store "Done Upgrade", "Done Terminate", "Done Patch"…
-- The Not Started, Pending and On Hold choices are removed. Their words stay readable: Not Started
-- as blank, Pending and On Hold as In Progress (only the demo data used them).

-- 1. Rows holding Pending or On Hold (or one of their words) take In Progress.
WITH ip AS (
    SELECT o."label" FROM "dropdown_options" o
    WHERE o."list" = 'EOS_STATUS' AND o."counts_as" = 'IN_PROGRESS'
    ORDER BY o."sort_order", o."id" LIMIT 1
), k AS (
    SELECT LOWER(BTRIM(REGEXP_REPLACE(o."label", '\s+', ' ', 'g'))) AS k
    FROM "dropdown_options" o WHERE o."list" = 'EOS_STATUS' AND o."counts_as" IN ('PENDING', 'ON_HOLD')
    UNION
    SELECT LOWER(BTRIM(REGEXP_REPLACE(al."value", '\s+', ' ', 'g')))
    FROM "dropdown_aliases" al JOIN "dropdown_options" o ON o."id" = al."option_id"
    WHERE o."list" = 'EOS_STATUS' AND o."counts_as" IN ('PENDING', 'ON_HOLD')
)
UPDATE "eos_actions" a
SET "source_status" = ip."label",
    "status" = CASE WHEN a."status" IN ('PENDING', 'ON_HOLD') THEN 'IN_PROGRESS'::"ActionStatus" ELSE a."status" END
FROM ip
WHERE LOWER(BTRIM(REGEXP_REPLACE(a."source_status", '\s+', ' ', 'g'))) IN (SELECT k FROM k);

-- 2. Rows holding Not Started (or one of its words) become blank, which counts as Not started.
WITH k AS (
    SELECT o."list", LOWER(BTRIM(REGEXP_REPLACE(o."label", '\s+', ' ', 'g'))) AS k
    FROM "dropdown_options" o WHERE o."list" IN ('EOS_STATUS', 'PATCHING_STATUS') AND o."counts_as" = 'NOT_STARTED'
    UNION
    SELECT o."list", LOWER(BTRIM(REGEXP_REPLACE(al."value", '\s+', ' ', 'g')))
    FROM "dropdown_aliases" al JOIN "dropdown_options" o ON o."id" = al."option_id"
    WHERE o."list" IN ('EOS_STATUS', 'PATCHING_STATUS') AND o."counts_as" = 'NOT_STARTED'
)
UPDATE "eos_actions" a SET "source_status" = NULL
WHERE LOWER(BTRIM(REGEXP_REPLACE(a."source_status", '\s+', ' ', 'g'))) IN (SELECT k FROM k WHERE k."list" = 'EOS_STATUS');

WITH k AS (
    SELECT LOWER(BTRIM(REGEXP_REPLACE(o."label", '\s+', ' ', 'g'))) AS k
    FROM "dropdown_options" o WHERE o."list" = 'PATCHING_STATUS' AND o."counts_as" = 'NOT_STARTED'
    UNION
    SELECT LOWER(BTRIM(REGEXP_REPLACE(al."value", '\s+', ' ', 'g')))
    FROM "dropdown_aliases" al JOIN "dropdown_options" o ON o."id" = al."option_id"
    WHERE o."list" = 'PATCHING_STATUS' AND o."counts_as" = 'NOT_STARTED'
)
UPDATE "patching_items" p SET "status" = NULL
WHERE LOWER(BTRIM(REGEXP_REPLACE(p."status", '\s+', ' ', 'g'))) IN (SELECT k FROM k);

-- 3. The removed choices' words move: Pending / On Hold to In Progress, Not Started to blank.
UPDATE "dropdown_aliases" al
SET "option_id" = (SELECT x."id" FROM "dropdown_options" x WHERE x."list" = 'EOS_STATUS' AND x."counts_as" = 'IN_PROGRESS' ORDER BY x."sort_order", x."id" LIMIT 1),
    "updated_at" = CURRENT_TIMESTAMP
FROM "dropdown_options" o
WHERE o."id" = al."option_id" AND o."list" = 'EOS_STATUS' AND o."counts_as" IN ('PENDING', 'ON_HOLD');

UPDATE "dropdown_aliases" al SET "option_id" = NULL, "updated_at" = CURRENT_TIMESTAMP
FROM "dropdown_options" o
WHERE o."id" = al."option_id" AND o."list" IN ('EOS_STATUS', 'PATCHING_STATUS') AND o."counts_as" = 'NOT_STARTED';

-- Their names stay readable the same way.
INSERT INTO "dropdown_aliases" ("list", "value", "option_id", "updated_at")
SELECT o."list", o."label",
       CASE WHEN o."counts_as" = 'NOT_STARTED' THEN NULL
            ELSE (SELECT x."id" FROM "dropdown_options" x WHERE x."list" = o."list" AND x."counts_as" = 'IN_PROGRESS' ORDER BY x."sort_order", x."id" LIMIT 1) END,
       CURRENT_TIMESTAMP
FROM "dropdown_options" o
WHERE ((o."list" = 'EOS_STATUS' AND o."counts_as" IN ('NOT_STARTED', 'PENDING', 'ON_HOLD'))
    OR (o."list" = 'PATCHING_STATUS' AND o."counts_as" = 'NOT_STARTED'))
  AND NOT EXISTS (SELECT 1 FROM "dropdown_aliases" al WHERE al."list" = o."list" AND LOWER(al."value") = LOWER(o."label"));

DELETE FROM "dropdown_options" o
WHERE (o."list" = 'EOS_STATUS' AND o."counts_as" IN ('NOT_STARTED', 'PENDING', 'ON_HOLD'))
   OR (o."list" = 'PATCHING_STATUS' AND o."counts_as" = 'NOT_STARTED');

-- In Progress and Done keep their places at the top of the list.
UPDATE "dropdown_options" o SET "sort_order" = s.n, "updated_at" = CURRENT_TIMESTAMP
FROM (SELECT x."id", ROW_NUMBER() OVER (PARTITION BY x."list" ORDER BY x."sort_order", x."id") AS n
      FROM "dropdown_options" x WHERE x."list" IN ('EOS_STATUS', 'PATCHING_STATUS')) s
WHERE o."id" = s."id" AND o."sort_order" <> s.n;

-- 4. Words such as "Done Terminate" are read by the "Done …" rule now, which keeps what follows Done.
DELETE FROM "dropdown_aliases" al
USING "dropdown_options" o
WHERE o."id" = al."option_id" AND o."counts_as" = 'COMPLETED' AND al."list" IN ('EOS_STATUS', 'PATCHING_STATUS')
  AND EXISTS (
      SELECT 1 FROM "dropdown_options" d
      WHERE d."list" = al."list" AND d."counts_as" = 'COMPLETED'
        AND STRPOS(LOWER(BTRIM(REGEXP_REPLACE(al."value", '\s+', ' ', 'g'))), LOWER(d."label") || ' ') = 1
  );

-- 5. The starting words (the same as DEFAULT_ALIASES in server/src/domain/dropdowns.js), where missing.
-- A database created by migrations had none for Status and Tindak Lanjut: the value mappings they
-- were copied from are only added by the seed, after the migrations.
WITH words("list", "value", "standard") AS (VALUES
    ('EOS_STATUS', '1. In Progress', 'IN_PROGRESS'),
    ('EOS_STATUS', 'In Progress Completion', 'IN_PROGRESS'),
    ('EOS_STATUS', '2. Done', 'COMPLETED'),
    ('EOS_STATUS', 'Completed', 'COMPLETED'),
    ('EOS_STATUS', 'Not Started', NULL),
    ('EOS_STATUS', '3. Pending', 'IN_PROGRESS'),
    ('EOS_STATUS', 'Pending', 'IN_PROGRESS'),
    ('EOS_STATUS', '4. On Hold', 'IN_PROGRESS'),
    ('EOS_STATUS', 'On Hold', 'IN_PROGRESS'),
    ('PATCHING_STATUS', '1. In Progress', 'IN_PROGRESS'),
    ('PATCHING_STATUS', 'In Progress Completion', 'IN_PROGRESS'),
    ('PATCHING_STATUS', '2. Done', 'COMPLETED'),
    ('PATCHING_STATUS', 'Completed', 'COMPLETED'),
    ('PATCHING_STATUS', 'Not Started', NULL),
    ('PATCHING_STATUS', 'Not Done', 'IN_PROGRESS'),
    ('EOS_TINDAK_LANJUT', 'Upgrade Create New Server', 'UPGRADE'),
    ('EOS_TINDAK_LANJUT', 'Upgrade In Place', 'UPGRADE'),
    ('EOS_TINDAK_LANJUT', 'Extend', 'MANAGE'),
    ('EOS_TINDAK_LANJUT', 'Decommission', 'TERMINATE')
)
INSERT INTO "dropdown_aliases" ("list", "value", "option_id", "updated_at")
SELECT w."list", w."value",
       (SELECT o."id" FROM "dropdown_options" o WHERE o."list" = w."list" AND o."counts_as" = w."standard" ORDER BY o."sort_order", o."id" LIMIT 1),
       CURRENT_TIMESTAMP
FROM words w
WHERE NOT EXISTS (SELECT 1 FROM "dropdown_aliases" al WHERE al."list" = w."list" AND LOWER(al."value") = LOWER(w."value"))
  AND NOT EXISTS (SELECT 1 FROM "dropdown_options" o WHERE o."list" = w."list" AND LOWER(o."label") = LOWER(w."value"))
  AND (w."standard" IS NULL OR EXISTS (SELECT 1 FROM "dropdown_options" o WHERE o."list" = w."list" AND o."counts_as" = w."standard"));

-- 6. Rows show the choice's name, and Done becomes "Done " + the Tindak Lanjut (a blank Tindak
-- Lanjut keeps plain Done). The counted status does not change; the original cell stays in the
-- source values.
WITH m AS (
    SELECT o."label", o."counts_as", LOWER(BTRIM(REGEXP_REPLACE(o."label", '\s+', ' ', 'g'))) AS k
    FROM "dropdown_options" o WHERE o."list" = 'EOS_STATUS'
    UNION ALL
    SELECT o."label", o."counts_as", LOWER(BTRIM(REGEXP_REPLACE(al."value", '\s+', ' ', 'g')))
    FROM "dropdown_aliases" al JOIN "dropdown_options" o ON o."id" = al."option_id" WHERE al."list" = 'EOS_STATUS'
)
UPDATE "eos_actions" a
SET "source_status" = CASE
        WHEN m."counts_as" = 'COMPLETED' AND NULLIF(BTRIM(a."tindak_lanjut_raw"), '') IS NOT NULL
        THEN LEFT(m."label" || ' ' || BTRIM(REGEXP_REPLACE(a."tindak_lanjut_raw", '\s+', ' ', 'g')), 100)
        ELSE m."label" END
FROM m
WHERE LOWER(BTRIM(REGEXP_REPLACE(a."source_status", '\s+', ' ', 'g'))) = m.k;

WITH m AS (
    SELECT o."label", o."counts_as", LOWER(BTRIM(REGEXP_REPLACE(o."label", '\s+', ' ', 'g'))) AS k
    FROM "dropdown_options" o WHERE o."list" = 'PATCHING_STATUS'
    UNION ALL
    SELECT o."label", o."counts_as", LOWER(BTRIM(REGEXP_REPLACE(al."value", '\s+', ' ', 'g')))
    FROM "dropdown_aliases" al JOIN "dropdown_options" o ON o."id" = al."option_id" WHERE al."list" = 'PATCHING_STATUS'
)
UPDATE "patching_items" p
SET "status" = CASE
        WHEN m."counts_as" = 'COMPLETED' AND NULLIF(BTRIM(p."tindak_lanjut"), '') IS NOT NULL
        THEN LEFT(m."label" || ' ' || BTRIM(REGEXP_REPLACE(p."tindak_lanjut", '\s+', ' ', 'g')), 100)
        ELSE m."label" END
FROM m
WHERE LOWER(BTRIM(REGEXP_REPLACE(p."status", '\s+', ' ', 'g'))) = m.k;
