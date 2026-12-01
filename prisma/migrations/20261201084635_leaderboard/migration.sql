-- AlterTable
ALTER TABLE `Assignment` ADD COLUMN `showLeaderboard` BOOLEAN NOT NULL DEFAULT true;

-- Bài giao có từ trước không tự bật bảng xếp hạng: giáo viên chưa từng đồng ý cho học sinh thấy điểm của nhau.
-- Bài tạo mới mặc định bật (ô tích trong form giao bài, giáo viên bỏ tích được).
UPDATE `Assignment` SET `showLeaderboard` = false;
