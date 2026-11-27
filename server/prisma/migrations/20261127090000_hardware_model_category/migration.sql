-- Category of a hardware model (e.g. Server, Storage), shown next to the model (2026-11-27).
-- Free text; the app offers the categories already in use, so new kinds of hardware need no code change.
ALTER TABLE `hardware_model_eos` ADD COLUMN `category` VARCHAR(50) NULL AFTER `model`;
CREATE INDEX `hardware_model_eos_category_idx` ON `hardware_model_eos`(`category`);
