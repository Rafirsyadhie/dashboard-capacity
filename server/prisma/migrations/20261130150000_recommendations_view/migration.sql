-- Viewers no longer see recommendations (2026-11-30): the Recommendations page and the
-- recommended mitigation on an EOS record or Patching finding need recommendations.view,
-- which only administrators and Capacity Management have. Priority, score and phase stay
-- visible to everyone who can see the record.

INSERT INTO `permissions` (`code`, `description`) VALUES
  ('recommendations.view', 'View the Recommendations page and the recommended mitigation on EOS records and Patching findings')
ON DUPLICATE KEY UPDATE `description` = VALUES(`description`);

UPDATE `permissions` SET `description` = 'View EOS OS, DB and Hardware records, the inventory, risks and follow-up progress' WHERE `code` = 'records.view';
UPDATE `permissions` SET `description` = 'View Patching findings and the Patching dashboard' WHERE `code` = 'patching.view';

UPDATE `roles`
SET `description` = 'Read-only: Patching findings and the Patching dashboard',
    `updated_at` = CURRENT_TIMESTAMP(3)
WHERE `code` = 'VIEWER_PATCHING';

INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_code`)
SELECT `id`, 'recommendations.view' FROM `roles` WHERE `code` IN ('ADMIN', 'CAPACITY');
