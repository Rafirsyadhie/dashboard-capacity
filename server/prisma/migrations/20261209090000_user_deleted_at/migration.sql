-- Deleting a user who already has history hides them instead of removing the row (2026-12-09).
ALTER TABLE "users" ADD COLUMN "deleted_at" TIMESTAMP(3);
