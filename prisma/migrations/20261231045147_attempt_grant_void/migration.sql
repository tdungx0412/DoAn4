-- AlterTable
ALTER TABLE `Attempt` ADD COLUMN `voidReason` VARCHAR(200) NULL,
    ADD COLUMN `voidedAt` DATETIME(3) NULL,
    MODIFY `status` ENUM('IN_PROGRESS', 'SUBMITTED', 'VOIDED') NOT NULL DEFAULT 'IN_PROGRESS';

-- CreateTable
CREATE TABLE `AttemptGrant` (
    `id` VARCHAR(191) NOT NULL,
    `assignmentId` VARCHAR(191) NOT NULL,
    `studentId` VARCHAR(191) NOT NULL,
    `extraAttempts` INTEGER NOT NULL DEFAULT 0,
    `closeAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `AttemptGrant_assignmentId_studentId_key`(`assignmentId`, `studentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `AttemptGrant` ADD CONSTRAINT `AttemptGrant_assignmentId_fkey` FOREIGN KEY (`assignmentId`) REFERENCES `Assignment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AttemptGrant` ADD CONSTRAINT `AttemptGrant_studentId_fkey` FOREIGN KEY (`studentId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
