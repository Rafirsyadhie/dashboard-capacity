-- CreateTable
CREATE TABLE `patching_items` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `ip_address` VARCHAR(100) NULL,
    `ip_address_normalized` VARCHAR(45) NULL,
    `app_name` VARCHAR(200) NULL,
    `plugin_name` VARCHAR(500) NULL,
    `solution` TEXT NULL,
    `first_seen` DATETIME(0) NULL,
    `first_seen_raw` VARCHAR(100) NULL,
    `pic` VARCHAR(150) NULL,
    `department` VARCHAR(100) NULL,
    `aging_status` VARCHAR(50) NULL,
    `sla_cisa` INTEGER NULL,
    `vuln_status` VARCHAR(50) NULL,
    `priority_cisa` VARCHAR(100) NULL,
    `tindak_lanjut` VARCHAR(100) NULL,
    `timeline` DATE NULL,
    `timeline_raw` VARCHAR(100) NULL,
    `count_days` INTEGER NULL,
    `status` VARCHAR(100) NULL,
    `dac` VARCHAR(100) NULL,
    `remark` TEXT NULL,
    `note` TEXT NULL,
    `identity_key` VARCHAR(600) NOT NULL,
    `origin` ENUM('IMPORT', 'MANUAL', 'SEED') NOT NULL DEFAULT 'MANUAL',
    `source_row_number` INTEGER NULL,
    `created_by` INTEGER NULL,
    `updated_by` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `patching_items_identity_key_idx`(`identity_key`),
    INDEX `patching_items_ip_address_normalized_idx`(`ip_address_normalized`),
    INDEX `patching_items_app_name_idx`(`app_name`),
    INDEX `patching_items_aging_status_idx`(`aging_status`),
    INDEX `patching_items_vuln_status_idx`(`vuln_status`),
    INDEX `patching_items_priority_cisa_idx`(`priority_cisa`),
    INDEX `patching_items_tindak_lanjut_idx`(`tindak_lanjut`),
    INDEX `patching_items_first_seen_idx`(`first_seen`),
    INDEX `patching_items_timeline_idx`(`timeline`),
    INDEX `patching_items_pic_idx`(`pic`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `patching_source_values` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `patching_item_id` INTEGER NOT NULL,
    `column_index` SMALLINT NOT NULL,
    `source_column` VARCHAR(255) NOT NULL,
    `raw_value` TEXT NULL,

    INDEX `patching_source_values_patching_item_id_column_index_idx`(`patching_item_id`, `column_index`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `patching_items` ADD CONSTRAINT `patching_items_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patching_items` ADD CONSTRAINT `patching_items_updated_by_fkey` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patching_source_values` ADD CONSTRAINT `patching_source_values_patching_item_id_fkey` FOREIGN KEY (`patching_item_id`) REFERENCES `patching_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
