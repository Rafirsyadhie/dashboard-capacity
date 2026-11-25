-- OS and its version are separate columns (decided 2026-11-25). The inventory sheet's
-- OperatingSystem ("Red Hat Enterprise Linux 7.9") is split into OS + OS Version: the version
-- starts at the first word that begins with a digit (domain/normalize.ts splitProductVersion).
-- operating_system keeps OS + space + version for search.
ALTER TABLE `inventory_items`
    ADD COLUMN `os_name` VARCHAR(100) NULL,
    ADD COLUMN `os_version` VARCHAR(100) NULL;

UPDATE `inventory_items`
SET `os_name` = LEFT(CASE WHEN REGEXP_INSTR(TRIM(`operating_system`), ' [vV]?[0-9]') > 0
        THEN LEFT(TRIM(`operating_system`), REGEXP_INSTR(TRIM(`operating_system`), ' [vV]?[0-9]') - 1)
        ELSE TRIM(`operating_system`) END, 100),
    `os_version` = LEFT(CASE WHEN REGEXP_INSTR(TRIM(`operating_system`), ' [vV]?[0-9]') > 0
        THEN SUBSTRING(TRIM(`operating_system`), REGEXP_INSTR(TRIM(`operating_system`), ' [vV]?[0-9]') + 1)
        ELSE NULL END, 100)
WHERE `operating_system` IS NOT NULL AND TRIM(`operating_system`) <> '';

UPDATE `inventory_items` SET `os_name` = 'Red Hat Enterprise Linux' WHERE LOWER(`os_name`) = 'rhel';
UPDATE `inventory_items` SET `operating_system` = NULLIF(CONCAT_WS(' ', `os_name`, `os_version`), '') WHERE `os_name` IS NOT NULL OR `os_version` IS NOT NULL;

CREATE INDEX `inventory_items_os_name_idx` ON `inventory_items`(`os_name`);
