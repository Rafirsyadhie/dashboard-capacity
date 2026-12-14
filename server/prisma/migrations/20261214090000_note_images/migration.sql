-- Images on team notes (2026-12-14): a note on an EOS record or a patching finding can carry
-- several images (PNG, JPEG, GIF or WebP). The bytes are kept in the database, so the backups
-- hold them and they go with their note, record or finding. Patching keeps its own table.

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

-- CreateIndex
CREATE INDEX "eos_record_note_images_note_id_position_idx" ON "eos_record_note_images"("note_id", "position");

-- CreateIndex
CREATE INDEX "patching_item_note_images_note_id_position_idx" ON "patching_item_note_images"("note_id", "position");

-- AddForeignKey
ALTER TABLE "eos_record_note_images" ADD CONSTRAINT "eos_record_note_images_note_id_fkey" FOREIGN KEY ("note_id") REFERENCES "eos_record_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patching_item_note_images" ADD CONSTRAINT "patching_item_note_images_note_id_fkey" FOREIGN KEY ("note_id") REFERENCES "patching_item_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
