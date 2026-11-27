-- AlterTable
ALTER TABLE `Attempt` ADD COLUMN `attemptNo` INTEGER NOT NULL DEFAULT 1;

-- CreateIndex
CREATE UNIQUE INDEX `Attempt_assignmentId_studentId_attemptNo_key` ON `Attempt`(`assignmentId`, `studentId`, `attemptNo`);
