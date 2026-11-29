import { renderMathToHtml } from "@/lib/math-html";
import { seededShuffle } from "@/lib/shuffle";

// Dữ liệu câu hỏi gửi cho HỌC SINH khi đang làm bài.
// Cố ý KHÔNG có isCorrect, correctText, explanation: hàm bên dưới chỉ chép đúng các trường được phép
// (danh sách trắng), nên dù nơi gọi lỡ truy vấn dư dữ liệu thì đáp án cũng không lọt xuống trình duyệt.

/** `contentHtml`: nội dung đã dựng công thức sẵn ở máy chủ (renderMathToHtml), để trình duyệt không cần KaTeX. */
export type ViewOption = { id: string; label: string; content: string; contentHtml: string };
export type ViewQuestion = {
  id: string;
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
  content: string;
  contentHtml: string;
  imageUrl: string | null;
  points: number;
  options: ViewOption[];
};

type SourceRow = {
  points: number;
  question: {
    id: string;
    type: ViewQuestion["type"];
    content: string;
    imageUrl: string | null;
    options: { id: string; label: string; content: string }[];
  };
};

const SINGLE_LETTERS = ["A", "B", "C", "D", "E", "F"];

/**
 * Thứ tự đáp án hiển thị cho một câu. Câu chọn 1 có bật xáo trộn thì xáo theo hạt giống (lượt làm + câu),
 * nhãn A, B, C, D đánh lại theo VỊ TRÍ mới; đáp án vẫn nhận biết bằng id. Dùng chung cho lúc làm bài
 * và lúc xem lại để hai bên luôn ra cùng thứ tự và cùng nhãn.
 */
export function displayOptions<T extends { id: string; label: string }>(
  options: readonly T[],
  type: ViewQuestion["type"],
  shuffleOptions: boolean,
  attemptId: string,
  questionId: string,
): T[] {
  if (type !== "SINGLE_CHOICE" || !shuffleOptions) return [...options];
  return seededShuffle(options, `${attemptId}:${questionId}`).map((o, i) => ({ ...o, label: SINGLE_LETTERS[i] ?? o.label }));
}

/** Câu theo thứ tự đã lưu của lượt làm; câu thiếu trong thứ tự vẫn hiện (đặt cuối), id lạ bị bỏ. */
export function orderQuestionIds(rowIds: readonly string[], order: readonly string[] | null): string[] {
  const known = new Set(rowIds);
  const chosen = (order ?? []).filter((id) => known.has(id));
  const seen = new Set(chosen);
  return [...chosen, ...rowIds.filter((id) => !seen.has(id))];
}

/**
 * Sắp câu hỏi theo thứ tự đã lưu của lượt làm và (nếu bật) xáo thứ tự đáp án của câu chọn 1.
 */
export function buildQuestionViews(
  rows: readonly SourceRow[],
  order: readonly string[] | null,
  shuffleOptions: boolean,
  attemptId: string,
): ViewQuestion[] {
  const byId = new Map(rows.map((r) => [r.question.id, r]));
  const orderedIds = orderQuestionIds(rows.map((r) => r.question.id), order);

  return orderedIds.map((id) => {
    const row = byId.get(id)!;
    const q = row.question;
    // Chỉ chép đúng các trường được phép (danh sách trắng), không bao giờ có isCorrect.
    const options = displayOptions(
      q.options.map((o) => ({ id: o.id, label: o.label, content: o.content, contentHtml: renderMathToHtml(o.content) })),
      q.type,
      shuffleOptions,
      attemptId,
      q.id,
    );

    return {
      id: q.id,
      type: q.type,
      content: q.content,
      contentHtml: renderMathToHtml(q.content),
      imageUrl: q.imageUrl,
      points: row.points,
      options,
    };
  });
}

/** Toàn bộ dữ liệu trang làm bài gửi cho trình duyệt. */
export type AttemptView = {
  attemptId: string;
  title: string;
  durationMin: number;
  startedAt: string;
  deadlineAt: string;
  /** Giờ máy chủ lúc tải trang, để trình duyệt tính độ lệch đồng hồ. */
  serverNow: string;
  questions: ViewQuestion[];
  answers: Record<string, { selected: unknown; textAnswer: string | null }>;
};
