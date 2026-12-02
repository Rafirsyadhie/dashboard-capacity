-- Dated "Backup Summary Status per DDMMYY" snapshots are no longer kept (removed 2026-12-02).
-- The original cells stay in eos_record_source_values.
DROP TABLE IF EXISTS "eos_status_snapshots";

-- Saved and historical column mappings that pointed at the removed snapshot target
-- become "preserved only".
DELETE FROM "source_column_mappings" WHERE "target_field" = 'snapshot';
UPDATE "import_column_mappings" SET "target_field" = NULL WHERE "target_field" = 'snapshot';
