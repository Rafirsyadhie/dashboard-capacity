-- Hardware model EOS, team decision of 2026-12-10 (option B): a model's End of Support is read from
-- the EOS Hardware records of its servers and is no longer saved per model. The saved dates are
-- already written on those records, so dropping them changes no record.
-- The page keeps per model the information typed by hand.
DROP INDEX IF EXISTS "hardware_model_eos_eos_date_idx";
ALTER TABLE "hardware_model_eos" DROP COLUMN "eos_date";

ALTER TABLE "hardware_model_eos"
    ADD COLUMN "generation" VARCHAR(100),
    ADD COLUMN "first_available" DATE,
    ADD COLUMN "sales_status" VARCHAR(100),
    ADD COLUMN "end_of_sale" DATE,
    ADD COLUMN "replacement" VARCHAR(150);
