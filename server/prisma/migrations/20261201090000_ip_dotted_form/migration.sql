-- IP Address in its dotted form (2026-12-01): Inventory and Patching store a recoverable IP
-- ("10,120,114,198", "010.120.4.171") as the normalised address. The normalised column was
-- already derived from the same value, so existing rows take it over. Unrecoverable values
-- stay as written. The original text remains in the import source values.

UPDATE `inventory_items`
SET `ip_address` = `ip_address_normalized`
WHERE `ip_address_normalized` IS NOT NULL AND BINARY `ip_address` <> BINARY `ip_address_normalized`;

UPDATE `patching_items`
SET `ip_address` = `ip_address_normalized`
WHERE `ip_address_normalized` IS NOT NULL AND BINARY `ip_address` <> BINARY `ip_address_normalized`;
