-- CISO, not "cisa" (2026-11-30): the original patching sheet misspells the two CISO columns as
-- sla_cisa and priority_cisa. The app now says sla_ciso and priority_ciso everywhere; the old
-- headers are still recognised on import (domain/patching.ts aliases).

ALTER TABLE `patching_items`
    RENAME COLUMN `sla_cisa` TO `sla_ciso`,
    RENAME COLUMN `priority_cisa` TO `priority_ciso`,
    RENAME INDEX `patching_items_priority_cisa_idx` TO `patching_items_priority_ciso_idx`;

-- Saved Patching scoring rules: points.cisa -> points.ciso (otherwise the saved values would fall back to the defaults).
UPDATE `app_settings`
SET `value` = REPLACE(`value`, '"cisa":', '"ciso":')
WHERE `key` = 'patching.scoring';

-- Change history keeps showing the right field name.
UPDATE `audit_log_changes` c
JOIN `audit_logs` a ON a.`id` = c.`audit_log_id`
SET c.`field_name` = CASE c.`field_name` WHEN 'slaCisa' THEN 'slaCiso' WHEN 'priorityCisa' THEN 'priorityCiso' ELSE c.`field_name` END
WHERE a.`entity_type` = 'patching_item' AND c.`field_name` IN ('slaCisa', 'priorityCisa');

UPDATE `audit_log_changes` c
JOIN `audit_logs` a ON a.`id` = c.`audit_log_id`
SET c.`field_name` = REPLACE(c.`field_name`, 'cisa.', 'ciso.')
WHERE a.`entity_type` = 'patching_scoring' AND c.`field_name` LIKE '%cisa.%';

UPDATE `audit_logs`
SET `summary` = REPLACE(REPLACE(`summary`, 'sla_cisa', 'sla_ciso'), 'priority_cisa', 'priority_ciso')
WHERE `entity_type` IN ('patching_item', 'patching_scoring') AND (`summary` LIKE '%sla\_cisa%' OR `summary` LIKE '%priority\_cisa%');
