-- "Team notes" on a patching finding (2026-11-27), shown under Monitoring history like the EOS record notes.
CREATE TABLE `patching_item_notes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `patching_item_id` INTEGER NOT NULL,
    `author_id` INTEGER NULL,
    `body` TEXT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `patching_item_notes_patching_item_id_created_at_idx`(`patching_item_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `patching_item_notes` ADD CONSTRAINT `patching_item_notes_patching_item_id_fkey` FOREIGN KEY (`patching_item_id`) REFERENCES `patching_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `patching_item_notes` ADD CONSTRAINT `patching_item_notes_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
