import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Trên Windows MySQL không phân biệt hoa thường tên bảng, nhưng MySQL trên Linux (nơi deploy) thì CÓ.
// Migration viết `assignment` thay vì `Assignment` sẽ chạy được trên máy nhưng hỏng khi deploy.
const MIGRATIONS = path.resolve(__dirname, "../../prisma/migrations");
const TABLES = ["User", "Subject", "Question", "Option", "Exam", "ExamQuestion", "Class", "ClassMember", "Assignment", "Attempt", "Answer", "PracticeAnswer", "PasswordResetToken", "AttemptGrant"];

describe("migration SQL", () => {
  const files = readdirSync(MIGRATIONS, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => path.join(MIGRATIONS, d.name, "migration.sql"));

  it.each(files.map((f) => [path.basename(path.dirname(f)), f] as const))("%s dùng đúng hoa thường tên bảng", (_name, file) => {
    const sql = readFileSync(file, "utf8");
    const refs = [...sql.matchAll(/(?:TABLE|ON|REFERENCES|INTO)\s+`([^`]+)`/g)].map((m) => m[1]);
    for (const t of refs) {
      const known = TABLES.find((x) => x.toLowerCase() === t.toLowerCase());
      if (known) expect(t, `${file}: \`${t}\` phải là \`${known}\``).toBe(known);
    }
  });

  // Bài giao có từ trước khi thêm cột không được tự bật bảng xếp hạng (giáo viên chưa từng đồng ý công khai điểm).
  it("migration bảng xếp hạng tắt bảng xếp hạng cho các bài giao đã có", () => {
    const file = files.find((f) => path.basename(path.dirname(f)).endsWith("_leaderboard"));
    expect(file, "không tìm thấy migration _leaderboard").toBeDefined();
    const sql = readFileSync(file!, "utf8");
    expect(sql).toMatch(/UPDATE\s+`Assignment`\s+SET\s+`showLeaderboard`\s*=\s*false/i);
  });
});
