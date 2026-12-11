-- Hardware model reference for Inventory Hardware (2026-12-11, the project owner's choice A): an EOS
-- date typed per model. It is used only for physical inventory servers of the model that have no
-- EOS Hardware record; a record's own EOS date always comes first, and no record is changed.
ALTER TABLE "hardware_model_eos" ADD COLUMN "reference_eos_date" DATE;
