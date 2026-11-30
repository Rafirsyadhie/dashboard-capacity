-- Deleting an additional follow-up action (2026-11-30): the row is marked deleted instead of
-- removed, so its history stays in the record's Monitoring history. The primary follow-up
-- (from the workbook) cannot be deleted.

ALTER TABLE `eos_actions` ADD COLUMN `deleted_at` DATETIME(3) NULL;
