import "server-only";
import { db } from "@/lib/db";
import { RESET_TOKEN_TTL_MS, generateResetToken, hashResetToken, isResetTokenShape } from "@/lib/password-reset";

// Phần chạm CSDL của chức năng quên mật khẩu, tách khỏi Server Action để kiểm thử tích hợp được.

const ONE_DAY_MS = 24 * 60 * 60_000;

/** Tạo mã mới cho người dùng (xóa mã cũ của họ). Trả về mã gốc để đưa vào thư; CSDL chỉ giữ bản băm. */
export async function issueResetToken(userId: string, now: Date = new Date()): Promise<string> {
  const token = generateResetToken();
  await db.$transaction([
    // Mỗi người chỉ giữ một mã còn hiệu lực; tiện thể dọn mã đã hết hạn quá một ngày của mọi người.
    db.passwordResetToken.deleteMany({ where: { OR: [{ userId }, { expiresAt: { lt: new Date(now.getTime() - ONE_DAY_MS) } }] } }),
    db.passwordResetToken.create({ data: { userId, tokenHash: hashResetToken(token), expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS) } }),
  ]);
  return token;
}

/**
 * Dùng mã để đặt mật khẩu mới (đã băm). Trả về false nếu mã sai, hết hạn hoặc đã dùng.
 * Mã được "giành" bằng một câu UPDATE có điều kiện nên hai yêu cầu cùng lúc chỉ một yêu cầu thắng.
 * Đổi xong: ghi passwordChangedAt (vô hiệu mọi phiên cũ) và xóa các mã còn lại của người đó.
 */
export async function consumeResetToken(token: string, passwordHash: string, now: Date = new Date()): Promise<boolean> {
  if (!isResetTokenShape(token)) return false;
  return db.$transaction(async (tx) => {
    const row = await tx.passwordResetToken.findUnique({ where: { tokenHash: hashResetToken(token) }, select: { id: true, userId: true } });
    if (!row) return false;
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: row.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (claimed.count !== 1) return false;
    await tx.user.update({ where: { id: row.userId }, data: { passwordHash, passwordChangedAt: now } });
    await tx.passwordResetToken.deleteMany({ where: { userId: row.userId, id: { not: row.id } } });
    return true;
  });
}
