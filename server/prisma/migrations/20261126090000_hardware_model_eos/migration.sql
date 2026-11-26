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
