-- =============================================================================
-- EOS Monitoring System — full schema (MySQL 8.x)
-- Generated from server/prisma/migrations. Prefer `npm run db:deploy`, which
-- applies migrations and records them in _prisma_migrations. Use this file only to
-- inspect the schema or to create it manually in an empty database (USE eos_monitoring;).
-- =============================================================================

-- Migration: 20261120144914_init
-- CreateTable
CREATE TABLE `roles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(40) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `description` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `roles_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `permissions` (
    `code` VARCHAR(64) NOT NULL,
    `description` VARCHAR(255) NOT NULL,

    PRIMARY KEY (`code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role_permissions` (
    `role_id` INTEGER NOT NULL,
    `permission_code` VARCHAR(64) NOT NULL,

    INDEX `role_permissions_permission_code_idx`(`permission_code`),
    PRIMARY KEY (`role_id`, `permission_code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `teams` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `description` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `teams_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `username` VARCHAR(50) NOT NULL,
    `full_name` VARCHAR(150) NOT NULL,
    `email` VARCHAR(150) NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role_id` INTEGER NOT NULL,
    `team_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `failed_login_count` INTEGER NOT NULL DEFAULT 0,
    `locked_until` DATETIME(3) NULL,
    `last_login_at` DATETIME(3) NULL,
    `password_changed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_username_key`(`username`),
    UNIQUE INDEX `users_email_key`(`email`),
    INDEX `users_role_id_idx`(`role_id`),
    INDEX `users_team_id_idx`(`team_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_sessions` (
    `id` CHAR(64) NOT NULL,
    `user_id` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `last_seen_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expires_at` DATETIME(3) NOT NULL,
    `revoked_at` DATETIME(3) NULL,
    `ip_address` VARCHAR(64) NULL,
    `user_agent` VARCHAR(255) NULL,

    INDEX `user_sessions_user_id_idx`(`user_id`),
    INDEX `user_sessions_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `applications` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(200) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `applications_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `infrastructure_assets` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `asset_name` VARCHAR(255) NULL,
    `ip_address` VARCHAR(100) NULL,
    `ip_address_normalized` VARCHAR(45) NULL,
    `identity_key` VARCHAR(400) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `infrastructure_assets_identity_key_idx`(`identity_key`),
    INDEX `infrastructure_assets_ip_address_normalized_idx`(`ip_address_normalized`),
    INDEX `infrastructure_assets_asset_name_idx`(`asset_name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `eos_records` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `category` ENUM('OS', 'DB', 'HW') NOT NULL,
    `asset_id` INTEGER NOT NULL,
    `record_key` VARCHAR(600) NOT NULL,
    `application_id` INTEGER NULL,
    `criticality` VARCHAR(50) NULL,
    `support_group` VARCHAR(100) NULL,
    `pic` VARCHAR(150) NULL,
    `serial_number` VARCHAR(150) NULL,
    `system_environment` VARCHAR(100) NULL,
    `environment` VARCHAR(50) NULL,
    `hardware_vendor` VARCHAR(100) NULL,
    `hardware_model` VARCHAR(150) NULL,
    `server_location` VARCHAR(100) NULL,
    `network_type` VARCHAR(50) NULL,
    `eos_date` DATE NULL,
    `eos_date_raw` VARCHAR(100) NULL,
    `eos_year` SMALLINT NULL,
    `eos_quarter` TINYINT NULL,
    `tahun_eos` VARCHAR(50) NULL,
    `kategori_nota_tahun` VARCHAR(50) NULL,
    `eos_near_status` VARCHAR(50) NULL,
    `esu_exception_flag` VARCHAR(20) NULL,
    `terminate_flag` VARCHAR(20) NULL,
    `waiting_project_flag` VARCHAR(20) NULL,
    `upgrade_flag` VARCHAR(20) NULL,
    `manage_flag` VARCHAR(20) NULL,
    `no_clarity_flag` VARCHAR(20) NULL,
    `origin` ENUM('IMPORT', 'MANUAL', 'SEED') NOT NULL DEFAULT 'MANUAL',
    `source_sheet` VARCHAR(100) NULL,
    `source_row_number` INTEGER NULL,
    `import_batch_id` INTEGER NULL,
    `last_import_batch_id` INTEGER NULL,
    `created_by` INTEGER NULL,
    `updated_by` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `eos_records_category_eos_date_idx`(`category`, `eos_date`),
    INDEX `eos_records_category_eos_year_eos_quarter_idx`(`category`, `eos_year`, `eos_quarter`),
    INDEX `eos_records_category_record_key_idx`(`category`, `record_key`),
    INDEX `eos_records_asset_id_idx`(`asset_id`),
    INDEX `eos_records_application_id_idx`(`application_id`),
    INDEX `eos_records_criticality_idx`(`criticality`),
    INDEX `eos_records_support_group_idx`(`support_group`),
    INDEX `eos_records_pic_idx`(`pic`),
    INDEX `eos_records_server_location_idx`(`server_location`),
    INDEX `eos_records_environment_idx`(`environment`),
    INDEX `eos_records_hardware_vendor_idx`(`hardware_vendor`),
    INDEX `eos_records_hardware_model_idx`(`hardware_model`),
    INDEX `eos_records_serial_number_idx`(`serial_number`),
    INDEX `eos_records_kategori_nota_tahun_idx`(`kategori_nota_tahun`),
    INDEX `eos_records_import_batch_id_source_row_number_idx`(`import_batch_id`, `source_row_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `os_details` (
    `eos_record_id` INTEGER NOT NULL,
    `os_normalized` VARCHAR(150) NULL,
    `os_name` VARCHAR(100) NULL,
    `os_version` VARCHAR(100) NULL,
    `eos_eos` VARCHAR(50) NULL,
    `q_penyelesaian` VARCHAR(50) NULL,
    `eos_action` VARCHAR(100) NULL,
    `eos_action_target_date` DATETIME(3) NULL,
    `eos_action_target_date_raw` VARCHAR(100) NULL,
    `eos_remarks` TEXT NULL,
    `os_januari_26` VARCHAR(150) NULL,
    `cek_os_m_vs_jan26` VARCHAR(50) NULL,
    `lkti_ojk` VARCHAR(100) NULL,
    `xx` VARCHAR(255) NULL,

    INDEX `os_details_os_normalized_idx`(`os_normalized`),
    INDEX `os_details_os_name_os_version_idx`(`os_name`, `os_version`),
    INDEX `os_details_eos_action_idx`(`eos_action`),
    PRIMARY KEY (`eos_record_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `database_details` (
    `eos_record_id` INTEGER NOT NULL,
    `db_name` VARCHAR(200) NULL,
    `db_technology` VARCHAR(100) NULL,
    `db_version` VARCHAR(100) NULL,

    INDEX `database_details_db_name_idx`(`db_name`),
    INDEX `database_details_db_technology_db_version_idx`(`db_technology`, `db_version`),
    PRIMARY KEY (`eos_record_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `eos_actions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `eos_record_id` INTEGER NOT NULL,
    `is_primary` BOOLEAN NOT NULL DEFAULT false,
    `title` VARCHAR(255) NULL,
    `mitigation_type` ENUM('UPGRADE', 'MANAGE', 'TERMINATE', 'UNDECIDED') NOT NULL DEFAULT 'UNDECIDED',
    `tindak_lanjut_raw` VARCHAR(100) NULL,
    `target_date` DATE NULL,
    `target_date_raw` VARCHAR(100) NULL,
    `status` ENUM('NOT_STARTED', 'IN_PROGRESS', 'PENDING', 'ON_HOLD', 'COMPLETED', 'UNMAPPED') NOT NULL DEFAULT 'NOT_STARTED',
    `status_origin` ENUM('IMPORT', 'MANUAL', 'SEED') NOT NULL DEFAULT 'MANUAL',
    `source_status` VARCHAR(100) NULL,
    `progress_percent` TINYINT NOT NULL DEFAULT 0,
    `responsible_pic` VARCHAR(150) NULL,
    `responsible_team` VARCHAR(100) NULL,
    `remark` TEXT NULL,
    `escalation_trigger` VARCHAR(150) NULL,
    `waktu_pelaporan_tindak_lanjut` VARCHAR(150) NULL,
    `completed_at` DATETIME(3) NULL,
    `created_by` INTEGER NULL,
    `updated_by` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `eos_actions_eos_record_id_is_primary_idx`(`eos_record_id`, `is_primary`),
    INDEX `eos_actions_status_idx`(`status`),
    INDEX `eos_actions_target_date_idx`(`target_date`),
    INDEX `eos_actions_mitigation_type_idx`(`mitigation_type`),
    INDEX `eos_actions_escalation_trigger_idx`(`escalation_trigger`),
    INDEX `eos_actions_source_status_idx`(`source_status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `eos_action_history` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `action_id` INTEGER NOT NULL,
    `change_set_id` CHAR(36) NOT NULL,
    `change_type` VARCHAR(30) NOT NULL,
    `field_name` VARCHAR(64) NULL,
    `old_value` TEXT NULL,
    `new_value` TEXT NULL,
    `note` TEXT NULL,
    `import_batch_id` INTEGER NULL,
    `changed_by` INTEGER NULL,
    `changed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `eos_action_history_action_id_changed_at_idx`(`action_id`, `changed_at`),
    INDEX `eos_action_history_change_set_id_idx`(`change_set_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `eos_record_source_values` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `eos_record_id` INTEGER NOT NULL,
    `column_index` SMALLINT NOT NULL,
    `source_column` VARCHAR(255) NOT NULL,
    `raw_value` TEXT NULL,
    `import_batch_id` INTEGER NULL,

    INDEX `eos_record_source_values_eos_record_id_column_index_idx`(`eos_record_id`, `column_index`),
    INDEX `eos_record_source_values_source_column_idx`(`source_column`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `eos_status_snapshots` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `eos_record_id` INTEGER NOT NULL,
    `snapshot_date` DATE NOT NULL,
    `source_column` VARCHAR(255) NOT NULL,
    `status_value` VARCHAR(150) NULL,
    `import_batch_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `eos_status_snapshots_snapshot_date_idx`(`snapshot_date`),
    UNIQUE INDEX `eos_status_snapshots_eos_record_id_source_column_key`(`eos_record_id`, `source_column`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `eos_recommendations` (
    `eos_record_id` INTEGER NOT NULL,
    `priority` ENUM('CRITICAL', 'HIGH', 'MEDIUM', 'LOW') NOT NULL,
    `score` SMALLINT NOT NULL,
    `phase` ENUM('REACHED', 'IMMEDIATE', 'MEDIUM_TERM', 'LONG_TERM', 'MONITOR', 'NO_DATE') NOT NULL,
    `recommended_action` ENUM('UPGRADE', 'MANAGE', 'TERMINATE', 'UNDECIDED') NOT NULL,
    `next_step` VARCHAR(500) NOT NULL,
    `suggested_start_date` DATE NULL,
    `recommended_target_date` DATE NULL,
    `days_to_eos` INTEGER NULL,
    `is_overdue` BOOLEAN NOT NULL DEFAULT false,
    `has_action_plan` BOOLEAN NOT NULL DEFAULT false,
    `reasons` TEXT NOT NULL,
    `rules_version` INTEGER NOT NULL,
    `computed_at` DATETIME(3) NOT NULL,

    INDEX `eos_recommendations_priority_idx`(`priority`),
    INDEX `eos_recommendations_phase_idx`(`phase`),
    INDEX `eos_recommendations_is_overdue_idx`(`is_overdue`),
    PRIMARY KEY (`eos_record_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `eos_record_notes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `eos_record_id` INTEGER NOT NULL,
    `author_id` INTEGER NULL,
    `body` TEXT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `eos_record_notes_eos_record_id_created_at_idx`(`eos_record_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `recommendation_thresholds` (
    `category` ENUM('OS', 'DB', 'HW') NOT NULL,
    `immediate_months` SMALLINT NOT NULL,
    `medium_term_months` SMALLINT NOT NULL,
    `long_term_months` SMALLINT NOT NULL,
    `base_lead_months` SMALLINT NOT NULL,
    `critical_extra_lead_months` SMALLINT NOT NULL,
    `completion_buffer_days` SMALLINT NOT NULL,
    `updated_by` INTEGER NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`category`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `value_mappings` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `mapping_type` ENUM('ACTION_STATUS', 'MITIGATION_TYPE', 'CRITICALITY') NOT NULL,
    `source_value` VARCHAR(150) NOT NULL,
    `standard_value` VARCHAR(50) NOT NULL,
    `updated_by` INTEGER NULL,
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `value_mappings_mapping_type_source_value_key`(`mapping_type`, `source_value`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `source_column_mappings` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `category` ENUM('OS', 'DB', 'HW') NOT NULL,
    `source_header` VARCHAR(255) NOT NULL,
    `occurrence` TINYINT NOT NULL DEFAULT 1,
    `target_field` VARCHAR(64) NOT NULL,
    `updated_by` INTEGER NULL,
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `source_column_mappings_category_source_header_occurrence_key`(`category`, `source_header`, `occurrence`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `app_settings` (
    `key` VARCHAR(64) NOT NULL,
    `value` VARCHAR(500) NOT NULL,
    `value_type` VARCHAR(20) NOT NULL,
    `description` VARCHAR(255) NULL,
    `updated_by` INTEGER NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `import_batches` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `category` ENUM('OS', 'DB', 'HW') NOT NULL,
    `file_name` VARCHAR(255) NOT NULL,
    `file_size` INTEGER NOT NULL,
    `file_hash` CHAR(64) NOT NULL,
    `stored_file` VARCHAR(255) NULL,
    `sheet_name` VARCHAR(100) NULL,
    `header_row` INTEGER NULL,
    `strategy` ENUM('UPSERT', 'INSERT_ONLY', 'REVIEW') NULL,
    `status` ENUM('UPLOADED', 'PREVIEWED', 'COMMITTED', 'CANCELLED', 'FAILED') NOT NULL DEFAULT 'UPLOADED',
    `total_rows` INTEGER NOT NULL DEFAULT 0,
    `inserted_rows` INTEGER NOT NULL DEFAULT 0,
    `updated_rows` INTEGER NOT NULL DEFAULT 0,
    `unchanged_rows` INTEGER NOT NULL DEFAULT 0,
    `skipped_rows` INTEGER NOT NULL DEFAULT 0,
    `failed_rows` INTEGER NOT NULL DEFAULT 0,
    `warning_rows` INTEGER NOT NULL DEFAULT 0,
    `error_message` TEXT NULL,
    `imported_by` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `committed_at` DATETIME(3) NULL,

    INDEX `import_batches_category_created_at_idx`(`category`, `created_at`),
    INDEX `import_batches_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `import_column_mappings` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `batch_id` INTEGER NOT NULL,
    `column_index` SMALLINT NOT NULL,
    `source_header` VARCHAR(255) NOT NULL,
    `target_field` VARCHAR(64) NULL,

    INDEX `import_column_mappings_batch_id_idx`(`batch_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `import_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `batch_id` INTEGER NOT NULL,
    `row_number` INTEGER NULL,
    `level` ENUM('ERROR', 'WARNING', 'INFO') NOT NULL,
    `code` VARCHAR(50) NOT NULL,
    `column_name` VARCHAR(255) NULL,
    `message` VARCHAR(1000) NOT NULL,
    `raw_value` TEXT NULL,

    INDEX `import_logs_batch_id_level_idx`(`batch_id`, `level`),
    INDEX `import_logs_batch_id_row_number_idx`(`batch_id`, `row_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `import_row_results` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `batch_id` INTEGER NOT NULL,
    `row_number` INTEGER NOT NULL,
    `outcome` ENUM('INSERTED', 'UPDATED', 'UNCHANGED', 'SKIPPED', 'FAILED') NOT NULL,
    `eos_record_id` INTEGER NULL,
    `message` VARCHAR(1000) NULL,

    INDEX `import_row_results_batch_id_outcome_idx`(`batch_id`, `outcome`),
    INDEX `import_row_results_eos_record_id_idx`(`eos_record_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `report_history` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `report_type` VARCHAR(64) NOT NULL,
    `format` ENUM('XLSX', 'CSV', 'PDF') NOT NULL,
    `filters` TEXT NULL,
    `row_count` INTEGER NOT NULL,
    `generated_by` INTEGER NOT NULL,
    `generated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `report_history_generated_at_idx`(`generated_at`),
    INDEX `report_history_generated_by_idx`(`generated_by`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NULL,
    `username` VARCHAR(50) NULL,
    `action` VARCHAR(64) NOT NULL,
    `entity_type` VARCHAR(64) NOT NULL,
    `entity_id` VARCHAR(64) NULL,
    `summary` VARCHAR(500) NOT NULL,
    `ip_address` VARCHAR(64) NULL,
    `user_agent` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_entity_type_entity_id_idx`(`entity_type`, `entity_id`),
    INDEX `audit_logs_created_at_idx`(`created_at`),
    INDEX `audit_logs_user_id_idx`(`user_id`),
    INDEX `audit_logs_action_idx`(`action`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_log_changes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `audit_log_id` INTEGER NOT NULL,
    `field_name` VARCHAR(64) NOT NULL,
    `old_value` TEXT NULL,
    `new_value` TEXT NULL,

    INDEX `audit_log_changes_audit_log_id_idx`(`audit_log_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_permission_code_fkey` FOREIGN KEY (`permission_code`) REFERENCES `permissions`(`code`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_team_id_fkey` FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_sessions` ADD CONSTRAINT `user_sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_records` ADD CONSTRAINT `eos_records_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `infrastructure_assets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_records` ADD CONSTRAINT `eos_records_application_id_fkey` FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_records` ADD CONSTRAINT `eos_records_import_batch_id_fkey` FOREIGN KEY (`import_batch_id`) REFERENCES `import_batches`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_records` ADD CONSTRAINT `eos_records_last_import_batch_id_fkey` FOREIGN KEY (`last_import_batch_id`) REFERENCES `import_batches`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_records` ADD CONSTRAINT `eos_records_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_records` ADD CONSTRAINT `eos_records_updated_by_fkey` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `os_details` ADD CONSTRAINT `os_details_eos_record_id_fkey` FOREIGN KEY (`eos_record_id`) REFERENCES `eos_records`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `database_details` ADD CONSTRAINT `database_details_eos_record_id_fkey` FOREIGN KEY (`eos_record_id`) REFERENCES `eos_records`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_actions` ADD CONSTRAINT `eos_actions_eos_record_id_fkey` FOREIGN KEY (`eos_record_id`) REFERENCES `eos_records`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_actions` ADD CONSTRAINT `eos_actions_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_actions` ADD CONSTRAINT `eos_actions_updated_by_fkey` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_action_history` ADD CONSTRAINT `eos_action_history_action_id_fkey` FOREIGN KEY (`action_id`) REFERENCES `eos_actions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_action_history` ADD CONSTRAINT `eos_action_history_changed_by_fkey` FOREIGN KEY (`changed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_record_source_values` ADD CONSTRAINT `eos_record_source_values_eos_record_id_fkey` FOREIGN KEY (`eos_record_id`) REFERENCES `eos_records`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_status_snapshots` ADD CONSTRAINT `eos_status_snapshots_eos_record_id_fkey` FOREIGN KEY (`eos_record_id`) REFERENCES `eos_records`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_recommendations` ADD CONSTRAINT `eos_recommendations_eos_record_id_fkey` FOREIGN KEY (`eos_record_id`) REFERENCES `eos_records`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_record_notes` ADD CONSTRAINT `eos_record_notes_eos_record_id_fkey` FOREIGN KEY (`eos_record_id`) REFERENCES `eos_records`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eos_record_notes` ADD CONSTRAINT `eos_record_notes_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `import_batches` ADD CONSTRAINT `import_batches_imported_by_fkey` FOREIGN KEY (`imported_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `import_column_mappings` ADD CONSTRAINT `import_column_mappings_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `import_batches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `import_logs` ADD CONSTRAINT `import_logs_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `import_batches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `import_row_results` ADD CONSTRAINT `import_row_results_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `import_batches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `import_row_results` ADD CONSTRAINT `import_row_results_eos_record_id_fkey` FOREIGN KEY (`eos_record_id`) REFERENCES `eos_records`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `report_history` ADD CONSTRAINT `report_history_generated_by_fkey` FOREIGN KEY (`generated_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_log_changes` ADD CONSTRAINT `audit_log_changes_audit_log_id_fkey` FOREIGN KEY (`audit_log_id`) REFERENCES `audit_logs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Migration: 20261121033244_inventory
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

-- Migration: 20261124080000_drop_workbook_note_columns
-- Workbook note columns: kept in the Excel sheet for the people filling it in, not data.
ALTER TABLE `eos_records`
    DROP COLUMN `esu_exception_flag`,
    DROP COLUMN `terminate_flag`,
    DROP COLUMN `waiting_project_flag`,
    DROP COLUMN `upgrade_flag`,
    DROP COLUMN `manage_flag`,
    DROP COLUMN `no_clarity_flag`;

ALTER TABLE `os_details`
    DROP COLUMN `os_januari_26`,
    DROP COLUMN `cek_os_m_vs_jan26`,
    DROP COLUMN `lkti_ojk`,
    DROP COLUMN `xx`;

-- Migration: 20261124120000_patching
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
    `sla_ciso` INTEGER NULL,
    `vuln_status` VARCHAR(50) NULL,
    `priority_ciso` VARCHAR(100) NULL,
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
    INDEX `patching_items_priority_ciso_idx`(`priority_ciso`),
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

-- Migration: 20261125090000_patching_count_days_computed
-- Count Days is the sheet formula =IF(ISBLANK(Timeline),"",ABS(Timeline-TODAY())): computed
-- by the app on the day, no longer stored (decided 2026-11-25). Imported cells stay in patching_source_values.
ALTER TABLE `patching_items` DROP COLUMN `count_days`;

-- Migration: 20261125120000_os_quarter_columns_computed
-- Q EOES and Q Penyelesaian are workbook formulas: the quarter ("27-Q1") of EOS_EOES_OS and of
-- Timeline. The app computes them, so they are no longer stored (decided 2026-11-25).
-- Imported cells stay in eos_record_source_values.
ALTER TABLE `os_details`
    DROP COLUMN `eos_eos`,
    DROP COLUMN `q_penyelesaian`;

-- Migration: 20261125150000_patching_progress
-- Progress (%) of a patching finding, like the progress of an EOS follow-up (added 2026-11-25).
-- Not a patching sheet column: filled in "Update follow-up"; Status Done sets it to 100.
ALTER TABLE `patching_items` ADD COLUMN `progress_percent` INTEGER NOT NULL DEFAULT 0;

-- Findings already Done start at 100%.
UPDATE `patching_items` SET `progress_percent` = 100 WHERE LOWER(TRIM(`status`)) IN ('done', 'completed');

-- Migration: 20261125170000_inventory_os_split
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

-- Migration: 20261126090000_hardware_model_eos
-- EOS date per hardware model (decided 2026-11-26): the EOS of a hardware unit follows its model.
-- EOS Hardware records whose Model matches model_key take eos_date (domain/hardware-models.ts).
CREATE TABLE `hardware_model_eos` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `vendor` VARCHAR(100) NULL,
    `model` VARCHAR(150) NOT NULL,
    `model_key` VARCHAR(150) NOT NULL,
    `eos_date` DATE NOT NULL,
    `notes` VARCHAR(500) NULL,
    `origin` ENUM('IMPORT', 'MANUAL', 'SEED') NOT NULL DEFAULT 'MANUAL',
    `created_by` INTEGER NULL,
    `updated_by` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `hardware_model_eos_model_key_key`(`model_key`),
    INDEX `hardware_model_eos_eos_date_idx`(`eos_date`),
    INDEX `hardware_model_eos_vendor_idx`(`vendor`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `hardware_model_eos` ADD CONSTRAINT `hardware_model_eos_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `hardware_model_eos` ADD CONSTRAINT `hardware_model_eos_updated_by_fkey` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
