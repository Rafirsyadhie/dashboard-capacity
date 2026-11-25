-- Progress (%) of a patching finding, like the progress of an EOS follow-up (added 2026-11-25).
-- Not a patching sheet column: filled in "Update follow-up"; Status Done sets it to 100.
ALTER TABLE `patching_items` ADD COLUMN `progress_percent` INTEGER NOT NULL DEFAULT 0;

-- Findings already Done start at 100%.
UPDATE `patching_items` SET `progress_percent` = 100 WHERE LOWER(TRIM(`status`)) IN ('done', 'completed');
