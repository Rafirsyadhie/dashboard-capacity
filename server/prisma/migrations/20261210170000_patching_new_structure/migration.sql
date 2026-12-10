-- Patching file structure of 2026-12-10 (BUSINESS_RULES §7): columns A–O of the new file.
-- Department becomes Group; Plugin Text, Aging Days, CVE, Exploit Available, Response SME and
-- Validasi Tim VA are new; Aging Status, Priority CISO, DAC and Note are removed (Team notes stay).
-- SLA CISO is no longer a file column: it is always 180 days, stored automatically.

ALTER TABLE "patching_items" RENAME COLUMN "department" TO "group_name";

ALTER TABLE "patching_items"
  ADD COLUMN "plugin_text" TEXT,
  ADD COLUMN "aging_days" INTEGER,
  ADD COLUMN "cve" TEXT,
  ADD COLUMN "exploit_available" VARCHAR(50),
  ADD COLUMN "response_sme" TEXT,
  ADD COLUMN "validasi_tim_va" TEXT;

DROP INDEX IF EXISTS "patching_items_aging_status_idx";
DROP INDEX IF EXISTS "patching_items_priority_ciso_idx";

ALTER TABLE "patching_items"
  DROP COLUMN "aging_status",
  DROP COLUMN "priority_ciso",
  DROP COLUMN "dac",
  DROP COLUMN "note";

UPDATE "patching_items" SET "sla_ciso" = 180 WHERE "sla_ciso" IS DISTINCT FROM 180;
ALTER TABLE "patching_items" ALTER COLUMN "sla_ciso" SET DEFAULT 180;
ALTER TABLE "patching_items" ALTER COLUMN "sla_ciso" SET NOT NULL;

-- Score points: Priority CISO no longer counts, the other points are raised (cut-offs unchanged).
UPDATE "app_settings"
SET "value" = (("value"::jsonb #- '{points,ciso}' #- '{timing,criticalEarlierMonths}')
  || jsonb_build_object('points', COALESCE("value"::jsonb -> 'points', '{}'::jsonb) - 'ciso'
       || '{"phase":{"PASSED":50,"URGENT":30,"UPCOMING":15,"PLANNED":5,"NO_DATE":15},"noTindakLanjut":20,"timelinePassed":20,"startPassedNotStarted":15,"unmappedStatus":5}'::jsonb))::text
WHERE "key" = 'patching.scoring';
