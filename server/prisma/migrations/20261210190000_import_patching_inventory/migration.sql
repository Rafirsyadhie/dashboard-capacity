-- Patching and Inventory are imported with the same wizard as the EOS sheets (2026-12-10): their
-- imports are recorded as import batches too (Import history, row outcomes, messages), with their
-- own saved column mappings. ImportKind replaces EosCategory on the two import tables.
CREATE TYPE "ImportKind" AS ENUM ('OS', 'DB', 'HW', 'PATCHING', 'INVENTORY');

ALTER TABLE "import_batches" ALTER COLUMN "category" TYPE "ImportKind" USING "category"::text::"ImportKind";
ALTER TABLE "source_column_mappings" ALTER COLUMN "category" TYPE "ImportKind" USING "category"::text::"ImportKind";

-- The finding or inventory row each imported row created or updated (cleared when it is deleted).
ALTER TABLE "import_row_results" ADD COLUMN "patching_item_id" INTEGER;
ALTER TABLE "import_row_results" ADD COLUMN "inventory_item_id" INTEGER;
CREATE INDEX "import_row_results_patching_item_id_idx" ON "import_row_results"("patching_item_id");
CREATE INDEX "import_row_results_inventory_item_id_idx" ON "import_row_results"("inventory_item_id");
ALTER TABLE "import_row_results" ADD CONSTRAINT "import_row_results_patching_item_id_fkey" FOREIGN KEY ("patching_item_id") REFERENCES "patching_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "import_row_results" ADD CONSTRAINT "import_row_results_inventory_item_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "inventory_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
