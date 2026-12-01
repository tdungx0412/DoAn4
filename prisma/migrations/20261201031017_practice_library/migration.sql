-- AlterTable
ALTER TABLE `Assignment` ADD COLUMN `isPublic` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `Exam` ADD COLUMN `topic` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `Assignment_isPublic_isActive_idx` ON `Assignment`(`isPublic`, `isActive`);
