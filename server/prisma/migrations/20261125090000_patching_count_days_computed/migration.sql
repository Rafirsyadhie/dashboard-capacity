-- Count Days is the sheet formula =IF(ISBLANK(Timeline),"",ABS(Timeline-TODAY())): computed
-- by the app on the day, no longer stored (decided 2026-11-25). Imported cells stay in patching_source_values.
ALTER TABLE `patching_items` DROP COLUMN `count_days`;
