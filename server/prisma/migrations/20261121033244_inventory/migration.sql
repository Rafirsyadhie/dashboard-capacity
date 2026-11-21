-- CreateTable
CREATE TABLE `inventory_items` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `ip_address` VARCHAR(100) NULL,
    `ip_address_normalized` VARCHAR(45) NULL,
    `hostname` VARCHAR(255) NULL,
    `klasifikasi` VARCHAR(100) NULL,
    `system_environment` VARCHAR(100) NULL,
    `application` VARCHAR(200) NULL,
    `server_function` VARCHAR(100) NULL,
    `criticality` VARCHAR(50) NULL,
    `group_name` VARCHAR(100) NULL,
    `pic` VARCHAR(150) NULL,
    `operating_system` VARCHAR(150) NULL,
    `eos_os_date` DATE NULL,
    `eos_os_date_raw` VARCHAR(100) NULL,
    `core` INTEGER NULL,
    `ram_gb` DOUBLE NULL,
    `total_disk` DOUBLE NULL,
    `hardware_model` VARCHAR(150) NULL,
    `vendor_hardware` VARCHAR(150) NULL,
    `os_vendor` VARCHAR(100) NULL,
    `is_virtual` VARCHAR(20) NULL,
    `lokasi_server` VARCHAR(100) NULL,
    `lokasi_vm` VARCHAR(100) NULL,
    `database_type` VARCHAR(150) NULL,
    `database_version` VARCHAR(100) NULL,
    `identity_key` VARCHAR(600) NOT NULL,
    `origin` ENUM('IMPORT', 'MANUAL', 'SEED') NOT NULL DEFAULT 'MANUAL',
    `source_row_number` INTEGER NULL,
    `created_by` INTEGER NULL,
    `updated_by` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `inventory_items_identity_key_idx`(`identity_key`),
    INDEX `inventory_items_ip_address_normalized_idx`(`ip_address_normalized`),
    INDEX `inventory_items_hostname_idx`(`hostname`),
    INDEX `inventory_items_server_function_idx`(`server_function`),
    INDEX `inventory_items_is_virtual_idx`(`is_virtual`),
    INDEX `inventory_items_database_type_idx`(`database_type`),
    INDEX `inventory_items_criticality_idx`(`criticality`),
    INDEX `inventory_items_eos_os_date_idx`(`eos_os_date`),
    INDEX `inventory_items_application_idx`(`application`),
    INDEX `inventory_items_lokasi_server_idx`(`lokasi_server`),
    INDEX `inventory_items_os_vendor_idx`(`os_vendor`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventory_source_values` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `inventory_item_id` INTEGER NOT NULL,
    `column_index` SMALLINT NOT NULL,
    `source_column` VARCHAR(255) NOT NULL,
    `raw_value` TEXT NULL,

    INDEX `inventory_source_values_inventory_item_id_column_index_idx`(`inventory_item_id`, `column_index`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `inventory_items` ADD CONSTRAINT `inventory_items_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_items` ADD CONSTRAINT `inventory_items_updated_by_fkey` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_source_values` ADD CONSTRAINT `inventory_source_values_inventory_item_id_fkey` FOREIGN KEY (`inventory_item_id`) REFERENCES `inventory_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
