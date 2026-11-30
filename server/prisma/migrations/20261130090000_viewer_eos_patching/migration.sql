-- A third read-only role (2026-11-30): "Viewer · EOS & Patching" sees what both
-- Viewer · EOS and Viewer · Patching see. User Management shows the three as one
-- "Viewer" role with an access choice.

INSERT INTO `roles` (`code`, `name`, `description`, `created_at`, `updated_at`) VALUES
  ('VIEWER_ALL', 'Viewer · EOS & Patching', 'Read-only: everything Viewer · EOS and Viewer · Patching can see', CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3))
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `description` = VALUES(`description`);

INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_code`)
SELECT r.`id`, p.`code`
FROM `roles` r
JOIN `permissions` p ON p.`code` IN ('dashboard.view', 'records.view', 'patching.view')
WHERE r.`code` = 'VIEWER_ALL';

-- Reports only if both existing viewer roles may export (Settings → Viewer access).
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_code`)
SELECT r.`id`, 'reports.export'
FROM `roles` r
WHERE r.`code` = 'VIEWER_ALL'
  AND (
    SELECT COUNT(*) FROM `role_permissions` rp JOIN `roles` v ON v.`id` = rp.`role_id`
    WHERE v.`code` IN ('VIEWER', 'VIEWER_PATCHING') AND rp.`permission_code` = 'reports.export'
  ) = 2;
