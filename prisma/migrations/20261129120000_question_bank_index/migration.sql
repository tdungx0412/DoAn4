-- Ngân hàng câu hỏi: WHERE authorId = ? AND deletedAt IS NULL ORDER BY createdAt DESC LIMIT 15
CREATE INDEX `Question_authorId_deletedAt_createdAt_idx` ON `Question`(`authorId`, `deletedAt`, `createdAt`);
