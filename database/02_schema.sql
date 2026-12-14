-- =============================================================================
-- EOS Monitoring System — full schema (PostgreSQL)
-- The schema as it stands after every migration in server/prisma/migrations (listed below),
-- in one file. Prefer `npm run db:deploy`, which applies the migrations and records them in
-- _prisma_migrations. Use this file only to inspect the schema or to create it manually in an
-- EMPTY database (connect to eos_monitoring as eos_app, then run it); a database made from it
-- has no migration records, so `npm run db:deploy` cannot be used on it afterwards.
-- Roles, permissions and default settings come from the seed (npm run db:seed); the app adds
-- the starting dropdown choices when those tables are empty.
--
-- Up to date with:
--   20261202090000_init_postgresql
--   20261202140000_drop_status_snapshots
--   20261209090000_user_deleted_at
--   20261209100000_eos_phase_completed
--   20261209120000_dropdown_lists
--   20261210090000_done_follows_tindak_lanjut
--   20261210150000_hw_model_information
--   20261210170000_patching_new_structure
--   20261210180000_import_dont_import
--   20261210190000_import_patching_inventory
--   20261211120000_hw_model_reference_eos_date
--   20261214090000_note_images
-- When a migration is added, regenerate it from a migrated database:
--   npx prisma migrate diff --from-empty --to-schema-datasource prisma/schema.prisma --script
-- (run in server/), then add the inet_aton function below, which Prisma does not list.
-- =============================================================================

-- CreateEnum
CREATE TYPE "ActionStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'PENDING', 'ON_HOLD', 'COMPLETED', 'UNMAPPED');

-- CreateEnum
CREATE TYPE "EosCategory" AS ENUM ('OS', 'DB', 'HW');

-- CreateEnum
CREATE TYPE "EosPhase" AS ENUM ('REACHED', 'IMMEDIATE', 'MEDIUM_TERM', 'LONG_TERM', 'MONITOR', 'NO_DATE', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ImportKind" AS ENUM ('OS', 'DB', 'HW', 'PATCHING', 'INVENTORY');

-- CreateEnum
CREATE TYPE "ImportLogLevel" AS ENUM ('ERROR', 'WARNING', 'INFO');

-- CreateEnum
CREATE TYPE "ImportRowOutcome" AS ENUM ('INSERTED', 'UPDATED', 'UNCHANGED', 'SKIPPED', 'FAILED');

-- CreateEnum
CREATE TYPE "ImportStatus" AS ENUM ('UPLOADED', 'PREVIEWED', 'COMMITTED', 'CANCELLED', 'FAILED');

-- CreateEnum
CREATE TYPE "ImportStrategy" AS ENUM ('UPSERT', 'INSERT_ONLY', 'REVIEW');

-- CreateEnum
CREATE TYPE "MappingType" AS ENUM ('ACTION_STATUS', 'MITIGATION_TYPE', 'CRITICALITY');

-- CreateEnum
CREATE TYPE "MitigationType" AS ENUM ('UPGRADE', 'MANAGE', 'TERMINATE', 'UNDECIDED');

-- CreateEnum
CREATE TYPE "Priority" AS ENUM ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "ReportFormat" AS ENUM ('XLSX', 'CSV', 'PDF');

-- CreateEnum
CREATE TYPE "ValueOrigin" AS ENUM ('IMPORT', 'MANUAL', 'SEED');

-- CreateTable
CREATE TABLE "app_settings" (
    "key" VARCHAR(64) NOT NULL,
    "value" VARCHAR(500) NOT NULL,
    "value_type" VARCHAR(20) NOT NULL,
    "description" VARCHAR(255),
    "updated_by" INTEGER,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "applications" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log_changes" (
    "id" SERIAL NOT NULL,
    "audit_log_id" INTEGER NOT NULL,
    "field_name" VARCHAR(64) NOT NULL,
    "old_value" TEXT,
    "new_value" TEXT,

    CONSTRAINT "audit_log_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER,
    "username" VARCHAR(50),
    "action" VARCHAR(64) NOT NULL,
    "entity_type" VARCHAR(64) NOT NULL,
    "entity_id" VARCHAR(64),
    "summary" VARCHAR(500) NOT NULL,
    "ip_address" VARCHAR(64),
    "user_agent" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "database_details" (
    "eos_record_id" INTEGER NOT NULL,
    "db_name" VARCHAR(200),
    "db_technology" VARCHAR(100),
    "db_version" VARCHAR(100),

    CONSTRAINT "database_details_pkey" PRIMARY KEY ("eos_record_id")
);

-- CreateTable
CREATE TABLE "dropdown_aliases" (
    "id" SERIAL NOT NULL,
    "list" VARCHAR(40) NOT NULL,
    "value" VARCHAR(100) NOT NULL,
    "option_id" INTEGER,
    "updated_by" INTEGER,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dropdown_aliases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dropdown_options" (
    "id" SERIAL NOT NULL,
    "list" VARCHAR(40) NOT NULL,
    "label" VARCHAR(100) NOT NULL,
    "counts_as" VARCHAR(30),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "updated_by" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dropdown_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eos_action_history" (
    "id" SERIAL NOT NULL,
    "action_id" INTEGER NOT NULL,
    "change_set_id" CHAR(36) NOT NULL,
    "change_type" VARCHAR(30) NOT NULL,
    "field_name" VARCHAR(64),
    "old_value" TEXT,
    "new_value" TEXT,
    "note" TEXT,
    "import_batch_id" INTEGER,
    "changed_by" INTEGER,
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "eos_action_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eos_actions" (
    "id" SERIAL NOT NULL,
    "eos_record_id" INTEGER NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "title" VARCHAR(255),
    "mitigation_type" "MitigationType" NOT NULL DEFAULT 'UNDECIDED',
    "tindak_lanjut_raw" VARCHAR(100),
    "target_date" DATE,
    "target_date_raw" VARCHAR(100),
    "status" "ActionStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "status_origin" "ValueOrigin" NOT NULL DEFAULT 'MANUAL',
    "source_status" VARCHAR(100),
    "progress_percent" SMALLINT NOT NULL DEFAULT 0,
    "responsible_pic" VARCHAR(150),
    "responsible_team" VARCHAR(100),
    "remark" TEXT,
    "escalation_trigger" VARCHAR(150),
    "waktu_pelaporan_tindak_lanjut" VARCHAR(150),
    "completed_at" TIMESTAMP(3),
    "created_by" INTEGER,
    "updated_by" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "eos_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eos_recommendations" (
    "eos_record_id" INTEGER NOT NULL,
    "priority" "Priority" NOT NULL,
    "score" SMALLINT NOT NULL,
    "phase" "EosPhase" NOT NULL,
    "recommended_action" "MitigationType" NOT NULL,
    "next_step" VARCHAR(500) NOT NULL,
    "suggested_start_date" DATE,
    "recommended_target_date" DATE,
    "days_to_eos" INTEGER,
    "is_overdue" BOOLEAN NOT NULL DEFAULT false,
    "has_action_plan" BOOLEAN NOT NULL DEFAULT false,
    "reasons" TEXT NOT NULL,
    "rules_version" INTEGER NOT NULL,
    "computed_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "eos_recommendations_pkey" PRIMARY KEY ("eos_record_id")
);

-- CreateTable
CREATE TABLE "eos_record_note_images" (
    "id" SERIAL NOT NULL,
    "note_id" INTEGER NOT NULL,
    "position" SMALLINT NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "content_type" VARCHAR(50) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "eos_record_note_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eos_record_notes" (
    "id" SERIAL NOT NULL,
    "eos_record_id" INTEGER NOT NULL,
    "author_id" INTEGER,
    "body" TEXT NOT NULL,
    "priority" VARCHAR(20),
    "status" VARCHAR(30),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "eos_record_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eos_record_source_values" (
    "id" SERIAL NOT NULL,
    "eos_record_id" INTEGER NOT NULL,
    "column_index" SMALLINT NOT NULL,
    "source_column" VARCHAR(255) NOT NULL,
    "raw_value" TEXT,
    "import_batch_id" INTEGER,

    CONSTRAINT "eos_record_source_values_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eos_records" (
    "id" SERIAL NOT NULL,
    "category" "EosCategory" NOT NULL,
    "asset_id" INTEGER NOT NULL,
    "record_key" VARCHAR(600) NOT NULL,
    "application_id" INTEGER,
    "criticality" VARCHAR(50),
    "support_group" VARCHAR(100),
    "pic" VARCHAR(150),
    "serial_number" VARCHAR(150),
    "system_environment" VARCHAR(100),
    "environment" VARCHAR(50),
    "hardware_vendor" VARCHAR(100),
    "hardware_model" VARCHAR(150),
    "server_location" VARCHAR(100),
    "network_type" VARCHAR(50),
    "eos_date" DATE,
    "eos_date_raw" VARCHAR(100),
    "eos_year" SMALLINT,
    "eos_quarter" SMALLINT,
    "tahun_eos" VARCHAR(50),
    "kategori_nota_tahun" VARCHAR(50),
    "eos_near_status" VARCHAR(50),
    "origin" "ValueOrigin" NOT NULL DEFAULT 'MANUAL',
    "source_sheet" VARCHAR(100),
    "source_row_number" INTEGER,
    "import_batch_id" INTEGER,
    "last_import_batch_id" INTEGER,
    "created_by" INTEGER,
    "updated_by" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "eos_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hardware_model_eos" (
    "id" SERIAL NOT NULL,
    "vendor" VARCHAR(100),
    "model" VARCHAR(150) NOT NULL,
    "category" VARCHAR(50),
    "model_key" VARCHAR(150) NOT NULL,
    "notes" VARCHAR(500),
    "origin" "ValueOrigin" NOT NULL DEFAULT 'MANUAL',
    "created_by" INTEGER,
    "updated_by" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "generation" VARCHAR(100),
    "first_available" DATE,
    "sales_status" VARCHAR(100),
    "end_of_sale" DATE,
    "replacement" VARCHAR(150),
    "reference_eos_date" DATE,

    CONSTRAINT "hardware_model_eos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_batches" (
    "id" SERIAL NOT NULL,
    "category" "ImportKind" NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "file_hash" CHAR(64) NOT NULL,
    "stored_file" VARCHAR(255),
    "sheet_name" VARCHAR(100),
    "header_row" INTEGER,
    "strategy" "ImportStrategy",
    "status" "ImportStatus" NOT NULL DEFAULT 'UPLOADED',
    "total_rows" INTEGER NOT NULL DEFAULT 0,
    "inserted_rows" INTEGER NOT NULL DEFAULT 0,
    "updated_rows" INTEGER NOT NULL DEFAULT 0,
    "unchanged_rows" INTEGER NOT NULL DEFAULT 0,
    "skipped_rows" INTEGER NOT NULL DEFAULT 0,
    "failed_rows" INTEGER NOT NULL DEFAULT 0,
    "warning_rows" INTEGER NOT NULL DEFAULT 0,
    "error_message" TEXT,
    "imported_by" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "committed_at" TIMESTAMP(3),

    CONSTRAINT "import_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_column_mappings" (
    "id" SERIAL NOT NULL,
    "batch_id" INTEGER NOT NULL,
    "column_index" SMALLINT NOT NULL,
    "source_header" VARCHAR(255) NOT NULL,
    "target_field" VARCHAR(64),

    CONSTRAINT "import_column_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_logs" (
    "id" SERIAL NOT NULL,
    "batch_id" INTEGER NOT NULL,
    "row_number" INTEGER,
    "level" "ImportLogLevel" NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "column_name" VARCHAR(255),
    "message" VARCHAR(1000) NOT NULL,
    "raw_value" TEXT,

    CONSTRAINT "import_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_row_results" (
    "id" SERIAL NOT NULL,
    "batch_id" INTEGER NOT NULL,
    "row_number" INTEGER NOT NULL,
    "outcome" "ImportRowOutcome" NOT NULL,
    "eos_record_id" INTEGER,
    "message" VARCHAR(1000),
    "patching_item_id" INTEGER,
    "inventory_item_id" INTEGER,

    CONSTRAINT "import_row_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "infrastructure_assets" (
    "id" SERIAL NOT NULL,
    "asset_name" VARCHAR(255),
    "ip_address" VARCHAR(100),
    "ip_address_normalized" VARCHAR(45),
    "identity_key" VARCHAR(400) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "infrastructure_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_items" (
    "id" SERIAL NOT NULL,
    "ip_address" VARCHAR(100),
    "ip_address_normalized" VARCHAR(45),
    "hostname" VARCHAR(255),
    "klasifikasi" VARCHAR(100),
    "system_environment" VARCHAR(100),
    "application" VARCHAR(200),
    "server_function" VARCHAR(100),
    "criticality" VARCHAR(50),
    "group_name" VARCHAR(100),
    "pic" VARCHAR(150),
    "operating_system" VARCHAR(150),
    "os_name" VARCHAR(100),
    "os_version" VARCHAR(100),
    "eos_os_date" DATE,
    "eos_os_date_raw" VARCHAR(100),
    "core" INTEGER,
    "ram_gb" DOUBLE PRECISION,
    "total_disk" DOUBLE PRECISION,
    "hardware_model" VARCHAR(150),
    "vendor_hardware" VARCHAR(150),
    "os_vendor" VARCHAR(100),
    "is_virtual" VARCHAR(20),
    "lokasi_server" VARCHAR(100),
    "lokasi_vm" VARCHAR(100),
    "database_type" VARCHAR(150),
    "database_version" VARCHAR(100),
    "identity_key" VARCHAR(600) NOT NULL,
    "origin" "ValueOrigin" NOT NULL DEFAULT 'MANUAL',
    "source_row_number" INTEGER,
    "created_by" INTEGER,
    "updated_by" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_source_values" (
    "id" SERIAL NOT NULL,
    "inventory_item_id" INTEGER NOT NULL,
    "column_index" SMALLINT NOT NULL,
    "source_column" VARCHAR(255) NOT NULL,
    "raw_value" TEXT,

    CONSTRAINT "inventory_source_values_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "os_details" (
    "eos_record_id" INTEGER NOT NULL,
    "os_normalized" VARCHAR(150),
    "os_name" VARCHAR(100),
    "os_version" VARCHAR(100),
    "eos_action" VARCHAR(100),
    "eos_action_target_date" TIMESTAMP(3),
    "eos_action_target_date_raw" VARCHAR(100),
    "eos_remarks" TEXT,

    CONSTRAINT "os_details_pkey" PRIMARY KEY ("eos_record_id")
);

-- CreateTable
CREATE TABLE "patching_item_note_images" (
    "id" SERIAL NOT NULL,
    "note_id" INTEGER NOT NULL,
    "position" SMALLINT NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "content_type" VARCHAR(50) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patching_item_note_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patching_item_notes" (
    "id" SERIAL NOT NULL,
    "patching_item_id" INTEGER NOT NULL,
    "author_id" INTEGER,
    "body" TEXT NOT NULL,
    "priority" VARCHAR(20),
    "status" VARCHAR(30),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patching_item_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patching_items" (
    "id" SERIAL NOT NULL,
    "ip_address" VARCHAR(100),
    "ip_address_normalized" VARCHAR(45),
    "app_name" VARCHAR(200),
    "plugin_name" VARCHAR(500),
    "solution" TEXT,
    "first_seen" TIMESTAMP(0),
    "first_seen_raw" VARCHAR(100),
    "pic" VARCHAR(150),
    "group_name" VARCHAR(100),
    "sla_ciso" INTEGER NOT NULL DEFAULT 180,
    "vuln_status" VARCHAR(50),
    "tindak_lanjut" VARCHAR(100),
    "timeline" DATE,
    "timeline_raw" VARCHAR(100),
    "status" VARCHAR(100),
    "remark" TEXT,
    "progress_percent" INTEGER NOT NULL DEFAULT 0,
    "identity_key" VARCHAR(600) NOT NULL,
    "origin" "ValueOrigin" NOT NULL DEFAULT 'MANUAL',
    "source_row_number" INTEGER,
    "created_by" INTEGER,
    "updated_by" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "plugin_text" TEXT,
    "aging_days" INTEGER,
    "cve" TEXT,
    "exploit_available" VARCHAR(50),
    "response_sme" TEXT,
    "validasi_tim_va" TEXT,

    CONSTRAINT "patching_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patching_source_values" (
    "id" SERIAL NOT NULL,
    "patching_item_id" INTEGER NOT NULL,
    "column_index" SMALLINT NOT NULL,
    "source_column" VARCHAR(255) NOT NULL,
    "raw_value" TEXT,

    CONSTRAINT "patching_source_values_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "code" VARCHAR(64) NOT NULL,
    "description" VARCHAR(255) NOT NULL,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "recommendation_thresholds" (
    "category" "EosCategory" NOT NULL,
    "immediate_months" SMALLINT NOT NULL,
    "medium_term_months" SMALLINT NOT NULL,
    "long_term_months" SMALLINT NOT NULL,
    "base_lead_months" SMALLINT NOT NULL,
    "critical_extra_lead_months" SMALLINT NOT NULL,
    "completion_buffer_days" SMALLINT NOT NULL,
    "updated_by" INTEGER,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recommendation_thresholds_pkey" PRIMARY KEY ("category")
);

-- CreateTable
CREATE TABLE "report_history" (
    "id" SERIAL NOT NULL,
    "report_type" VARCHAR(64) NOT NULL,
    "format" "ReportFormat" NOT NULL,
    "filters" TEXT,
    "row_count" INTEGER NOT NULL,
    "generated_by" INTEGER NOT NULL,
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" INTEGER NOT NULL,
    "permission_code" VARCHAR(64) NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_code")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" SERIAL NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "source_column_mappings" (
    "id" SERIAL NOT NULL,
    "category" "ImportKind" NOT NULL,
    "source_header" VARCHAR(255) NOT NULL,
    "occurrence" SMALLINT NOT NULL DEFAULT 1,
    "target_field" VARCHAR(64) NOT NULL,
    "updated_by" INTEGER,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "source_column_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teams" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_sessions" (
    "id" CHAR(64) NOT NULL,
    "user_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "ip_address" VARCHAR(64),
    "user_agent" VARCHAR(255),

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "username" VARCHAR(50) NOT NULL,
    "full_name" VARCHAR(150) NOT NULL,
    "email" VARCHAR(150),
    "password_hash" VARCHAR(255) NOT NULL,
    "role_id" INTEGER NOT NULL,
    "team_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "failed_login_count" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "last_login_at" TIMESTAMP(3),
    "password_changed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "value_mappings" (
    "id" SERIAL NOT NULL,
    "mapping_type" "MappingType" NOT NULL,
    "source_value" VARCHAR(150) NOT NULL,
    "standard_value" VARCHAR(50) NOT NULL,
    "updated_by" INTEGER,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "value_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "applications_name_key" ON "applications"("name" ASC);

-- CreateIndex
CREATE INDEX "audit_log_changes_audit_log_id_idx" ON "audit_log_changes"("audit_log_id" ASC);

-- CreateIndex
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action" ASC);

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at" ASC);

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type" ASC, "entity_id" ASC);

-- CreateIndex
CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs"("user_id" ASC);

-- CreateIndex
CREATE INDEX "database_details_db_name_idx" ON "database_details"("db_name" ASC);

-- CreateIndex
CREATE INDEX "database_details_db_technology_db_version_idx" ON "database_details"("db_technology" ASC, "db_version" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "dropdown_aliases_list_value_key" ON "dropdown_aliases"("list" ASC, "value" ASC);

-- CreateIndex
CREATE INDEX "dropdown_aliases_option_id_idx" ON "dropdown_aliases"("option_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "dropdown_options_list_label_key" ON "dropdown_options"("list" ASC, "label" ASC);

-- CreateIndex
CREATE INDEX "eos_action_history_action_id_changed_at_idx" ON "eos_action_history"("action_id" ASC, "changed_at" ASC);

-- CreateIndex
CREATE INDEX "eos_action_history_change_set_id_idx" ON "eos_action_history"("change_set_id" ASC);

-- CreateIndex
CREATE INDEX "eos_actions_eos_record_id_is_primary_idx" ON "eos_actions"("eos_record_id" ASC, "is_primary" ASC);

-- CreateIndex
CREATE INDEX "eos_actions_escalation_trigger_idx" ON "eos_actions"("escalation_trigger" ASC);

-- CreateIndex
CREATE INDEX "eos_actions_mitigation_type_idx" ON "eos_actions"("mitigation_type" ASC);

-- CreateIndex
CREATE INDEX "eos_actions_source_status_idx" ON "eos_actions"("source_status" ASC);

-- CreateIndex
CREATE INDEX "eos_actions_status_idx" ON "eos_actions"("status" ASC);

-- CreateIndex
CREATE INDEX "eos_actions_target_date_idx" ON "eos_actions"("target_date" ASC);

-- CreateIndex
CREATE INDEX "eos_recommendations_is_overdue_idx" ON "eos_recommendations"("is_overdue" ASC);

-- CreateIndex
CREATE INDEX "eos_recommendations_phase_idx" ON "eos_recommendations"("phase" ASC);

-- CreateIndex
CREATE INDEX "eos_recommendations_priority_idx" ON "eos_recommendations"("priority" ASC);

-- CreateIndex
CREATE INDEX "eos_record_note_images_note_id_position_idx" ON "eos_record_note_images"("note_id" ASC, "position" ASC);

-- CreateIndex
CREATE INDEX "eos_record_notes_eos_record_id_created_at_idx" ON "eos_record_notes"("eos_record_id" ASC, "created_at" ASC);

-- CreateIndex
CREATE INDEX "eos_record_source_values_eos_record_id_column_index_idx" ON "eos_record_source_values"("eos_record_id" ASC, "column_index" ASC);

-- CreateIndex
CREATE INDEX "eos_record_source_values_source_column_idx" ON "eos_record_source_values"("source_column" ASC);

-- CreateIndex
CREATE INDEX "eos_records_application_id_idx" ON "eos_records"("application_id" ASC);

-- CreateIndex
CREATE INDEX "eos_records_asset_id_idx" ON "eos_records"("asset_id" ASC);

-- CreateIndex
CREATE INDEX "eos_records_category_eos_date_idx" ON "eos_records"("category" ASC, "eos_date" ASC);

-- CreateIndex
CREATE INDEX "eos_records_category_eos_year_eos_quarter_idx" ON "eos_records"("category" ASC, "eos_year" ASC, "eos_quarter" ASC);

-- CreateIndex
CREATE INDEX "eos_records_category_record_key_idx" ON "eos_records"("category" ASC, "record_key" ASC);

-- CreateIndex
CREATE INDEX "eos_records_criticality_idx" ON "eos_records"("criticality" ASC);

-- CreateIndex
CREATE INDEX "eos_records_environment_idx" ON "eos_records"("environment" ASC);

-- CreateIndex
CREATE INDEX "eos_records_hardware_model_idx" ON "eos_records"("hardware_model" ASC);

-- CreateIndex
CREATE INDEX "eos_records_hardware_vendor_idx" ON "eos_records"("hardware_vendor" ASC);

-- CreateIndex
CREATE INDEX "eos_records_import_batch_id_source_row_number_idx" ON "eos_records"("import_batch_id" ASC, "source_row_number" ASC);

-- CreateIndex
CREATE INDEX "eos_records_kategori_nota_tahun_idx" ON "eos_records"("kategori_nota_tahun" ASC);

-- CreateIndex
CREATE INDEX "eos_records_pic_idx" ON "eos_records"("pic" ASC);

-- CreateIndex
CREATE INDEX "eos_records_serial_number_idx" ON "eos_records"("serial_number" ASC);

-- CreateIndex
CREATE INDEX "eos_records_server_location_idx" ON "eos_records"("server_location" ASC);

-- CreateIndex
CREATE INDEX "eos_records_support_group_idx" ON "eos_records"("support_group" ASC);

-- CreateIndex
CREATE INDEX "hardware_model_eos_category_idx" ON "hardware_model_eos"("category" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "hardware_model_eos_model_key_key" ON "hardware_model_eos"("model_key" ASC);

-- CreateIndex
CREATE INDEX "hardware_model_eos_vendor_idx" ON "hardware_model_eos"("vendor" ASC);

-- CreateIndex
CREATE INDEX "import_batches_category_created_at_idx" ON "import_batches"("category" ASC, "created_at" ASC);

-- CreateIndex
CREATE INDEX "import_batches_status_idx" ON "import_batches"("status" ASC);

-- CreateIndex
CREATE INDEX "import_column_mappings_batch_id_idx" ON "import_column_mappings"("batch_id" ASC);

-- CreateIndex
CREATE INDEX "import_logs_batch_id_level_idx" ON "import_logs"("batch_id" ASC, "level" ASC);

-- CreateIndex
CREATE INDEX "import_logs_batch_id_row_number_idx" ON "import_logs"("batch_id" ASC, "row_number" ASC);

-- CreateIndex
CREATE INDEX "import_row_results_batch_id_outcome_idx" ON "import_row_results"("batch_id" ASC, "outcome" ASC);

-- CreateIndex
CREATE INDEX "import_row_results_eos_record_id_idx" ON "import_row_results"("eos_record_id" ASC);

-- CreateIndex
CREATE INDEX "import_row_results_inventory_item_id_idx" ON "import_row_results"("inventory_item_id" ASC);

-- CreateIndex
CREATE INDEX "import_row_results_patching_item_id_idx" ON "import_row_results"("patching_item_id" ASC);

-- CreateIndex
CREATE INDEX "infrastructure_assets_asset_name_idx" ON "infrastructure_assets"("asset_name" ASC);

-- CreateIndex
CREATE INDEX "infrastructure_assets_identity_key_idx" ON "infrastructure_assets"("identity_key" ASC);

-- CreateIndex
CREATE INDEX "infrastructure_assets_ip_address_normalized_idx" ON "infrastructure_assets"("ip_address_normalized" ASC);

-- CreateIndex
CREATE INDEX "inventory_items_application_idx" ON "inventory_items"("application" ASC);

-- CreateIndex
CREATE INDEX "inventory_items_criticality_idx" ON "inventory_items"("criticality" ASC);

-- CreateIndex
CREATE INDEX "inventory_items_database_type_idx" ON "inventory_items"("database_type" ASC);

-- CreateIndex
CREATE INDEX "inventory_items_eos_os_date_idx" ON "inventory_items"("eos_os_date" ASC);

-- CreateIndex
CREATE INDEX "inventory_items_hostname_idx" ON "inventory_items"("hostname" ASC);

-- CreateIndex
CREATE INDEX "inventory_items_identity_key_idx" ON "inventory_items"("identity_key" ASC);

-- CreateIndex
CREATE INDEX "inventory_items_ip_address_normalized_idx" ON "inventory_items"("ip_address_normalized" ASC);

-- CreateIndex
CREATE INDEX "inventory_items_is_virtual_idx" ON "inventory_items"("is_virtual" ASC);

-- CreateIndex
CREATE INDEX "inventory_items_lokasi_server_idx" ON "inventory_items"("lokasi_server" ASC);

-- CreateIndex
CREATE INDEX "inventory_items_os_name_idx" ON "inventory_items"("os_name" ASC);

-- CreateIndex
CREATE INDEX "inventory_items_os_vendor_idx" ON "inventory_items"("os_vendor" ASC);

-- CreateIndex
CREATE INDEX "inventory_items_server_function_idx" ON "inventory_items"("server_function" ASC);

-- CreateIndex
CREATE INDEX "inventory_source_values_inventory_item_id_column_index_idx" ON "inventory_source_values"("inventory_item_id" ASC, "column_index" ASC);

-- CreateIndex
CREATE INDEX "os_details_eos_action_idx" ON "os_details"("eos_action" ASC);

-- CreateIndex
CREATE INDEX "os_details_os_name_os_version_idx" ON "os_details"("os_name" ASC, "os_version" ASC);

-- CreateIndex
CREATE INDEX "os_details_os_normalized_idx" ON "os_details"("os_normalized" ASC);

-- CreateIndex
CREATE INDEX "patching_item_note_images_note_id_position_idx" ON "patching_item_note_images"("note_id" ASC, "position" ASC);

-- CreateIndex
CREATE INDEX "patching_item_notes_patching_item_id_created_at_idx" ON "patching_item_notes"("patching_item_id" ASC, "created_at" ASC);

-- CreateIndex
CREATE INDEX "patching_items_app_name_idx" ON "patching_items"("app_name" ASC);

-- CreateIndex
CREATE INDEX "patching_items_first_seen_idx" ON "patching_items"("first_seen" ASC);

-- CreateIndex
CREATE INDEX "patching_items_identity_key_idx" ON "patching_items"("identity_key" ASC);

-- CreateIndex
CREATE INDEX "patching_items_ip_address_normalized_idx" ON "patching_items"("ip_address_normalized" ASC);

-- CreateIndex
CREATE INDEX "patching_items_pic_idx" ON "patching_items"("pic" ASC);

-- CreateIndex
CREATE INDEX "patching_items_timeline_idx" ON "patching_items"("timeline" ASC);

-- CreateIndex
CREATE INDEX "patching_items_tindak_lanjut_idx" ON "patching_items"("tindak_lanjut" ASC);

-- CreateIndex
CREATE INDEX "patching_items_vuln_status_idx" ON "patching_items"("vuln_status" ASC);

-- CreateIndex
CREATE INDEX "patching_source_values_patching_item_id_column_index_idx" ON "patching_source_values"("patching_item_id" ASC, "column_index" ASC);

-- CreateIndex
CREATE INDEX "report_history_generated_at_idx" ON "report_history"("generated_at" ASC);

-- CreateIndex
CREATE INDEX "report_history_generated_by_idx" ON "report_history"("generated_by" ASC);

-- CreateIndex
CREATE INDEX "role_permissions_permission_code_idx" ON "role_permissions"("permission_code" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "source_column_mappings_category_source_header_occurrence_key" ON "source_column_mappings"("category" ASC, "source_header" ASC, "occurrence" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "teams_name_key" ON "teams"("name" ASC);

-- CreateIndex
CREATE INDEX "user_sessions_expires_at_idx" ON "user_sessions"("expires_at" ASC);

-- CreateIndex
CREATE INDEX "user_sessions_user_id_idx" ON "user_sessions"("user_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email" ASC);

-- CreateIndex
CREATE INDEX "users_role_id_idx" ON "users"("role_id" ASC);

-- CreateIndex
CREATE INDEX "users_team_id_idx" ON "users"("team_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "value_mappings_mapping_type_source_value_key" ON "value_mappings"("mapping_type" ASC, "source_value" ASC);

-- AddForeignKey
ALTER TABLE "audit_log_changes" ADD CONSTRAINT "audit_log_changes_audit_log_id_fkey" FOREIGN KEY ("audit_log_id") REFERENCES "audit_logs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "database_details" ADD CONSTRAINT "database_details_eos_record_id_fkey" FOREIGN KEY ("eos_record_id") REFERENCES "eos_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dropdown_aliases" ADD CONSTRAINT "dropdown_aliases_option_id_fkey" FOREIGN KEY ("option_id") REFERENCES "dropdown_options"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_action_history" ADD CONSTRAINT "eos_action_history_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "eos_actions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_action_history" ADD CONSTRAINT "eos_action_history_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_actions" ADD CONSTRAINT "eos_actions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_actions" ADD CONSTRAINT "eos_actions_eos_record_id_fkey" FOREIGN KEY ("eos_record_id") REFERENCES "eos_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_actions" ADD CONSTRAINT "eos_actions_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_recommendations" ADD CONSTRAINT "eos_recommendations_eos_record_id_fkey" FOREIGN KEY ("eos_record_id") REFERENCES "eos_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_record_note_images" ADD CONSTRAINT "eos_record_note_images_note_id_fkey" FOREIGN KEY ("note_id") REFERENCES "eos_record_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_record_notes" ADD CONSTRAINT "eos_record_notes_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_record_notes" ADD CONSTRAINT "eos_record_notes_eos_record_id_fkey" FOREIGN KEY ("eos_record_id") REFERENCES "eos_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_record_source_values" ADD CONSTRAINT "eos_record_source_values_eos_record_id_fkey" FOREIGN KEY ("eos_record_id") REFERENCES "eos_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_records" ADD CONSTRAINT "eos_records_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_records" ADD CONSTRAINT "eos_records_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "infrastructure_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_records" ADD CONSTRAINT "eos_records_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_records" ADD CONSTRAINT "eos_records_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_records" ADD CONSTRAINT "eos_records_last_import_batch_id_fkey" FOREIGN KEY ("last_import_batch_id") REFERENCES "import_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eos_records" ADD CONSTRAINT "eos_records_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hardware_model_eos" ADD CONSTRAINT "hardware_model_eos_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hardware_model_eos" ADD CONSTRAINT "hardware_model_eos_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_batches" ADD CONSTRAINT "import_batches_imported_by_fkey" FOREIGN KEY ("imported_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_column_mappings" ADD CONSTRAINT "import_column_mappings_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_logs" ADD CONSTRAINT "import_logs_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_row_results" ADD CONSTRAINT "import_row_results_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_row_results" ADD CONSTRAINT "import_row_results_eos_record_id_fkey" FOREIGN KEY ("eos_record_id") REFERENCES "eos_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_row_results" ADD CONSTRAINT "import_row_results_inventory_item_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "inventory_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_row_results" ADD CONSTRAINT "import_row_results_patching_item_id_fkey" FOREIGN KEY ("patching_item_id") REFERENCES "patching_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_source_values" ADD CONSTRAINT "inventory_source_values_inventory_item_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "inventory_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "os_details" ADD CONSTRAINT "os_details_eos_record_id_fkey" FOREIGN KEY ("eos_record_id") REFERENCES "eos_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patching_item_note_images" ADD CONSTRAINT "patching_item_note_images_note_id_fkey" FOREIGN KEY ("note_id") REFERENCES "patching_item_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patching_item_notes" ADD CONSTRAINT "patching_item_notes_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patching_item_notes" ADD CONSTRAINT "patching_item_notes_patching_item_id_fkey" FOREIGN KEY ("patching_item_id") REFERENCES "patching_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patching_items" ADD CONSTRAINT "patching_items_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patching_items" ADD CONSTRAINT "patching_items_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patching_source_values" ADD CONSTRAINT "patching_source_values_patching_item_id_fkey" FOREIGN KEY ("patching_item_id") REFERENCES "patching_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_history" ADD CONSTRAINT "report_history_generated_by_fkey" FOREIGN KEY ("generated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_code_fkey" FOREIGN KEY ("permission_code") REFERENCES "permissions"("code") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- inet_aton(text): an IPv4 address as a number, for sorting IP addresses numerically (like
-- MySQL's INET_ATON). NULL when the value is not a dotted IPv4 address.
CREATE FUNCTION "inet_aton"(ip TEXT) RETURNS BIGINT
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN ip ~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$' THEN (
    SELECT CASE WHEN o[1] <= 255 AND o[2] <= 255 AND o[3] <= 255 AND o[4] <= 255
      THEN (o[1] << 24) + (o[2] << 16) + (o[3] << 8) + o[4] END
    FROM (SELECT string_to_array(ip, '.')::BIGINT[] AS o) AS parts)
  END
$$;
