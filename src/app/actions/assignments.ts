"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/dal";
import { generateCode } from "@/lib/class-code";
import { lockExamRow } from "@/lib/exam-lock";
import { parseAssignmentForm, type AssignmentErrors } from "@/lib/assignment-schemas";

export type AssignmentFormState = { errors?: AssignmentErrors; message?: string } | undefined;

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export async function createAssignment(_state: AssignmentFormState, formData: FormData): Promise<AssignmentFormState> {
  const user = await requireRole("TEACHER");

  const parsed = parseAssignmentForm(formData);
  if (!parsed.ok) return { errors: parsed.errors };
  const a = parsed.data;

  // Đề phải của chính giáo viên và có ít nhất một câu. Không tin examId từ trình duyệt.
  const exam = await db.exam.findFirst({
    where: { id: a.examId, ownerId: user.id },
    select: { id: true, _count: { select: { questions: true } } },
  });
  if (!exam) return { errors: { examId: ["Không tìm thấy đề."] } };
  if (exam._count.questions === 0) return { errors: { examId: ["Đề chưa có câu nào, hãy thêm câu trước khi giao."] } };

  // Lớp phải của chính giáo viên và chưa lưu trữ.
  if (a.classId) {
    const cls = await db.class.findFirst({
      where: { id: a.classId, teacherId: user.id, isArchived: false },
      select: { id: true },
    });
    if (!cls) return { errors: { classId: ["Lớp không hợp lệ hoặc đã lưu trữ."] } };
  }

  // Mã tham gia phải duy nhất: thử lại vài lần nếu trùng.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      // Khóa dòng đề trước khi giao (cùng khóa với thao tác thêm câu): đề không bị sửa chen vào giữa lúc kiểm tra và lúc giao.
      const created = await db.$transaction(async (tx) => {
        await lockExamRow(tx, exam.id);
        if ((await tx.examQuestion.count({ where: { examId: exam.id } })) === 0) return null;
        return tx.assignment.create({
          data: {
            examId: exam.id,
            classId: a.classId ?? null,
            code: generateCode(),
            openAt: a.openAt ?? null,
            closeAt: a.closeAt ?? null,
            durationMin: a.durationMin,
            maxAttempts: a.maxAttempts,
            shuffleQuestions: a.shuffleQuestions,
            shuffleOptions: a.shuffleOptions,
            showAnswers: a.showAnswers,
            showLeaderboard: a.showLeaderboard,
          },
          select: { id: true },
        });
      });
      if (!created) return { errors: { examId: ["Đề chưa có câu nào, hãy thêm câu trước khi giao."] } };
      revalidatePath("/teacher/assignments");
      revalidatePath(`/teacher/exams/${exam.id}`);
      redirect(`/teacher/assignments/${created.id}`);
    } catch (error) {
      if (isUniqueViolation(error)) continue;
      throw error; // redirect() cũng ném lỗi đặc biệt, phải để nó đi tiếp
    }
  }
  return { message: "Không tạo được mã bài giao, hãy thử lại." };
}

/** Đóng hoặc mở lại thủ công. Quyền sở hữu kiểm tra qua chủ sở hữu của đề ngay trong truy vấn. */
export async function setAssignmentActive(assignmentId: string, active: boolean) {
  const user = await requireRole("TEACHER");
  await db.assignment.updateMany({
    where: { id: assignmentId, exam: { ownerId: user.id } },
    data: { isActive: active },
  });
  revalidatePath(`/teacher/assignments/${assignmentId}`);
  revalidatePath("/teacher/assignments");
}

/** Bật hoặc tắt bảng xếp hạng với học sinh. Quyền sở hữu kiểm tra qua chủ sở hữu của đề ngay trong truy vấn. */
export async function setLeaderboardVisible(assignmentId: string, visible: boolean) {
  const user = await requireRole("TEACHER");
  await db.assignment.updateMany({
    where: { id: assignmentId, exam: { ownerId: user.id } },
    data: { showLeaderboard: visible },
  });
  revalidatePath(`/teacher/assignments/${assignmentId}`);
  revalidatePath(`/teacher/assignments/${assignmentId}/results`);
}
