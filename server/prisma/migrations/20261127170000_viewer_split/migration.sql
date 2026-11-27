-- The Viewer role is split in two (2026-11-27):
--   VIEWER          -> "Viewer · EOS": EOS OS, DB and Hardware, the inventory and the EOS dashboard (existing viewers keep this).
--   VIEWER_PATCHING -> "Viewer · Patching": Patching only.
-- Patching gets its own permission, patching.view; records.view and dashboard.view no longer open Patching.

INSERT INTO `permissions` (`code`, `description`) VALUES
  ('patching.view', 'View Patching findings, the Patching dashboard and Patching recommendations')
ON DUPLICATE KEY UPDATE `description` = VALUES(`description`);

UPDATE `permissions` SET `description` = 'View the EOS dashboard' WHERE `code` = 'dashboard.view';
UPDATE `permissions` SET `description` = 'View EOS OS, DB and Hardware records, the inventory, EOS recommendations, risks and follow-up progress' WHERE `code` = 'records.view';

UPDATE `roles`
SET `name` = 'Viewer · EOS',
    `description` = 'Read-only: EOS Operating System, DB and Hardware, the inventory and the EOS dashboard',
    `updated_at` = CURRENT_TIMESTAMP(3)
WHERE `code` = 'VIEWER';

INSERT INTO `roles` (`code`, `name`, `description`, `created_at`, `updated_at`) VALUES
  ('VIEWER_PATCHING', 'Viewer · Patching', 'Read-only: Patching findings, the Patching dashboard and Patching recommendations', CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3))
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `description` = VALUES(`description`);

-- Administrators, Capacity Management and the Patching viewer see Patching.
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_code`)
SELECT `id`, 'patching.view' FROM `roles` WHERE `code` IN ('ADMIN', 'CAPACITY', 'VIEWER_PATCHING');

-- The Patching viewer may export only if viewers could export before the split (Settings → Access).
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_code`)
SELECT p.`id`, 'reports.export'
FROM `roles` p
WHERE p.`code` = 'VIEWER_PATCHING'
  AND EXISTS (
    SELECT 1 FROM `role_permissions` rp JOIN `roles` v ON v.`id` = rp.`role_id`
    WHERE v.`code` = 'VIEWER' AND rp.`permission_code` = 'reports.export'
  );
