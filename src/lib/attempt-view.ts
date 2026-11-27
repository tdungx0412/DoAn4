import { seededShuffle } from "@/lib/shuffle";

// Dữ liệu câu hỏi gửi cho HỌC SINH khi đang làm bài.
// Cố ý KHÔNG có isCorrect, correctText, explanation: hàm bên dưới chỉ chép đúng các trường được phép
// (danh sách trắng), nên dù nơi gọi lỡ truy vấn dư dữ liệu thì đáp án cũng không lọt xuống trình duyệt.

export type ViewOption = { id: string; label: string; content: string };
export type ViewQuestion = {
  id: string;
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
  content: string;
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
 * Sắp câu hỏi theo thứ tự đã lưu của lượt làm và (nếu bật) xáo thứ tự đáp án của câu chọn 1.
 * Nhãn A, B, C, D của câu chọn 1 hiển thị theo VỊ TRÍ mới; đáp án vẫn lưu theo id nên không lệch.
 */
export function buildQuestionViews(
  rows: readonly SourceRow[],
  order: readonly string[] | null,
  shuffleOptions: boolean,
  attemptId: string,
): ViewQuestion[] {
  const byId = new Map(rows.map((r) => [r.question.id, r]));
  const orderedIds = [
    ...(order ?? []).filter((id) => byId.has(id)),
    // Câu nào không có trong thứ tự đã lưu (không nên xảy ra) vẫn hiện, đặt cuối.
    ...rows.map((r) => r.question.id).filter((id) => !(order ?? []).includes(id)),
  ];

  return orderedIds.map((id) => {
    const row = byId.get(id)!;
    const q = row.question;

    let options = q.options.map((o) => ({ id: o.id, label: o.label, content: o.content }));
    if (q.type === "SINGLE_CHOICE" && shuffleOptions) {
      options = seededShuffle(options, `${attemptId}:${q.id}`).map((o, i) => ({
        ...o,
        label: SINGLE_LETTERS[i] ?? o.label,
      }));
    }

    return {
      id: q.id,
      type: q.type,
      content: q.content,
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
