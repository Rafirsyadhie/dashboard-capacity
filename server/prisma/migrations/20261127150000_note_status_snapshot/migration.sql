-- Team notes remember the priority and follow-up status at the time they were written (2026-11-27).
-- Older notes keep NULL: their status at that time is not known.
ALTER TABLE `eos_record_notes` ADD COLUMN `priority` VARCHAR(20) NULL AFTER `body`, ADD COLUMN `status` VARCHAR(30) NULL AFTER `priority`;
ALTER TABLE `patching_item_notes` ADD COLUMN `priority` VARCHAR(20) NULL AFTER `body`, ADD COLUMN `status` VARCHAR(30) NULL AFTER `priority`;
