"use server";

import * as z from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/dal";
import { generateCode } from "@/lib/class-code";
import { canJoinClass, decideJoin } from "@/lib/class-rules";
import { limiter, RULES, tooManyMessage } from "@/lib/rate-limit";
import { ClassSchema, JoinClassSchema, type ClassFormState } from "@/lib/class-schemas";

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

function readClassForm(formData: FormData) {
  return {
    name: formData.get("name"),
    schoolYear: formData.get("schoolYear"),
    subjectId: formData.get("subjectId"),
    autoApprove: formData.get("autoApprove") === "on",
    joinEnabled: formData.get("joinEnabled") === "on",
  };
}

function classValues(formData: FormData) {
  return { name: str(formData.get("name")), schoolYear: str(formData.get("schoolYear")), subjectId: str(formData.get("subjectId")) };
}

/** Kiểm tra môn học có tồn tại (không tin id từ trình duyệt). */
async function subjectExists(subjectId: string | undefined) {
  if (!subjectId) return true;
  return (await db.subject.count({ where: { id: subjectId } })) > 0;
}

// ---------- Giáo viên ----------

export async function createClass(_state: ClassFormState, formData: FormData): Promise<ClassFormState> {
  const user = await requireRole("TEACHER");
  const values = classValues(formData);

  const parsed = ClassSchema.safeParse(readClassForm(formData));
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };
  const { name, schoolYear, subjectId, autoApprove, joinEnabled } = parsed.data;
  if (!(await subjectExists(subjectId))) return { errors: { subjectId: ["Môn học không tồn tại."] }, values };

  // Mã lớp phải duy nhất: thử lại vài lần nếu trùng.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const created = await db.class.create({
        data: {
          teacherId: user.id,
          name,
          schoolYear,
          subjectId,
          autoApprove,
          joinEnabled,
          joinCode: generateCode(),
        },
        select: { id: true },
      });
      revalidatePath("/teacher/classes");
      redirect(`/teacher/classes/${created.id}`);
    } catch (error) {
      if (isUniqueViolation(error)) continue;
      throw error; // redirect() cũng ném lỗi đặc biệt, phải để nó đi tiếp
    }
  }
  return { message: "Không tạo được mã lớp, hãy thử lại.", values };
}

export async function updateClass(classId: string, _state: ClassFormState, formData: FormData): Promise<ClassFormState> {
  const user = await requireRole("TEACHER");
  const values = classValues(formData);

  const parsed = ClassSchema.safeParse(readClassForm(formData));
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };
  const { name, schoolYear, subjectId, autoApprove, joinEnabled } = parsed.data;
  if (!(await subjectExists(subjectId))) return { errors: { subjectId: ["Môn học không tồn tại."] }, values };

  // teacherId nằm trong where: không sửa được lớp của người khác.
  const result = await db.class.updateMany({
    where: { id: classId, teacherId: user.id },
    data: { name, schoolYear: schoolYear ?? null, subjectId: subjectId ?? null, autoApprove, joinEnabled },
  });
  if (result.count === 0) return { message: "Không tìm thấy lớp.", values };

  revalidatePath(`/teacher/classes/${classId}`);
  revalidatePath("/teacher/classes");
  return { ok: true, values };
}

export async function regenerateJoinCode(classId: string) {
  const user = await requireRole("TEACHER");
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await db.class.updateMany({
        where: { id: classId, teacherId: user.id },
        data: { joinCode: generateCode() },
      });
      break;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  revalidatePath(`/teacher/classes/${classId}`);
}

export async function setClassArchived(classId: string, archived: boolean) {
  const user = await requireRole("TEACHER");
  await db.class.updateMany({
    where: { id: classId, teacherId: user.id },
    // Lưu trữ thì đồng thời tắt nhận thành viên mới.
    data: archived ? { isArchived: true, joinEnabled: false } : { isArchived: false },
  });
  revalidatePath(`/teacher/classes/${classId}`);
  revalidatePath("/teacher/classes");
}

export async function approveMember(classId: string, studentId: string) {
  const user = await requireRole("TEACHER");
  await db.classMember.updateMany({
    // Chỉ duyệt được nếu lớp thuộc giáo viên này.
    where: { classId, studentId, status: "PENDING", class: { teacherId: user.id } },
    data: { status: "APPROVED" },
  });
  revalidatePath(`/teacher/classes/${classId}`);
}

/** Từ chối yêu cầu hoặc xóa học sinh khỏi lớp. Điểm các bài đã làm vẫn giữ nguyên. */
export async function removeMember(classId: string, studentId: string) {
  const user = await requireRole("TEACHER");
  await db.classMember.deleteMany({
    where: { classId, studentId, class: { teacherId: user.id } },
  });
  revalidatePath(`/teacher/classes/${classId}`);
}

// ---------- Học sinh ----------

export async function joinClass(_state: ClassFormState, formData: FormData): Promise<ClassFormState> {
  const user = await requireRole("STUDENT");
  const values = { code: str(formData.get("code")) };

  const parsed = JoinClassSchema.safeParse({ code: formData.get("code") });
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };

  // Chống dò mã lớp: nhập sai quá nhiều lần thì phải đợi.
  const guessKey = `code-guess:${user.id}`;
  // Ghi nhận lần thử ngay lúc kiểm tra (xem RateLimiter.consume); mã đúng thì hoàn lại.
  const gate = limiter.consume(guessKey, RULES.codeGuess);
  if (gate.blocked) return { message: tooManyMessage(gate.retryAfterMs), values };

  const cls = await db.class.findUnique({
    where: { joinCode: parsed.data.code },
    select: { id: true, name: true, autoApprove: true, joinEnabled: true, isArchived: true },
  });
  // Cùng một thông báo cho mã sai và lớp không nhận thành viên, để không dò được lớp nào tồn tại.
  if (!cls || !canJoinClass(cls)) {
    return { message: "Mã lớp không đúng hoặc lớp hiện không nhận thành viên.", values };
  }
  limiter.release(guessKey, gate.ticket);

  const existing = await db.classMember.findUnique({
    where: { classId_studentId: { classId: cls.id, studentId: user.id } },
    select: { status: true },
  });
  const outcome = decideJoin(cls, existing);

  if (outcome.kind === "already-member") return { message: `Bạn đã ở trong lớp ${cls.name}.`, values: {} };
  if (outcome.kind === "already-pending") return { message: `Yêu cầu vào lớp ${cls.name} đang chờ giáo viên duyệt.`, values: {} };

  try {
    await db.classMember.create({
      data: { classId: cls.id, studentId: user.id, status: outcome.status },
    });
  } catch (error) {
    // Bấm hai lần liên tiếp: khóa chính (classId, studentId) chặn bản ghi thứ hai.
    if (!isUniqueViolation(error)) throw error;
  }

  revalidatePath("/student/classes");
  const text =
    outcome.status === "APPROVED"
      ? `Đã vào lớp ${cls.name}.`
      : `Đã gửi yêu cầu vào lớp ${cls.name}. Hãy chờ giáo viên duyệt.`;
  return { ok: true, message: text, values: {} };
}

export async function leaveClass(classId: string) {
  const user = await requireRole("STUDENT");
  await db.classMember.deleteMany({ where: { classId, studentId: user.id } });
  revalidatePath("/student/classes");
}
