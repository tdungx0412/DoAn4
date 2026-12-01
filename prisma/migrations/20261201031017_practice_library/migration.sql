-- AlterTable
ALTER TABLE `assignment` ADD COLUMN `isPublic` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `exam` ADD COLUMN `topic` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `Assignment_isPublic_isActive_idx` ON `Assignment`(`isPublic`, `isActive`);
