import { describe, expect, it } from "vitest";
import { renderMathToHtml } from "@/lib/math-html";
import { parseQuestionForm } from "@/lib/question-schemas";
import { PRACTICE_MIN_QUESTIONS, PRACTICE_SUBJECTS } from "./index";
import { practiceQuestionToFormData } from "./to-form-data";

// Sao chép từ prisma/seed.ts: tên môn trong kho đề phải trùng tên trong bảng Subject.
const SUBJECTS = [
  "Toán",
  "Vật lí",
  "Hóa học",
  "Sinh học",
  "Tiếng Anh",
  "Lịch sử",
  "Địa lí",
  "Giáo dục kinh tế và pháp luật",
  "Tin học",
];

// So khớp giữ phân biệt hoa thường: $F(b)$ khác $f(b)$ trong toán, Aa khác aa trong di truyền.
const squash = (s: string) => s.trim().replace(/\s+/g, " ");

describe("kho đề luyện tập: danh sách môn", () => {
  it("tên môn hợp lệ và không trùng", () => {
    const names = PRACTICE_SUBJECTS.map((s) => s.subject);
    for (const n of names) expect(SUBJECTS).toContain(n);
    expect(new Set(names).size).toBe(names.length);
  });
  it("đủ 9 môn, đúng thứ tự trong prisma/seed.ts", () => {
    expect(PRACTICE_SUBJECTS.map((s) => s.subject)).toEqual(SUBJECTS);
  });
});

describe.each(PRACTICE_SUBJECTS.map((s) => [s.subject, s] as const))("môn %s", (_name, subject) => {
  it("đúng 2 chủ đề khác nhau, thời gian hợp lệ", () => {
    expect(subject.topics).toHaveLength(2);
    expect(subject.topics[0].topic).not.toBe(subject.topics[1].topic);
    expect(subject.durationMin).toBeGreaterThan(0);
  });

  describe.each(subject.topics.map((t) => [t.topic, t] as const))("chủ đề %s", (_topic, topic) => {
    it(`có ít nhất ${PRACTICE_MIN_QUESTIONS} câu, không trùng nội dung`, () => {
      expect(topic.questions.length).toBeGreaterThanOrEqual(PRACTICE_MIN_QUESTIONS);
      const seen = new Set<string>();
      for (const q of topic.questions) {
        const key = squash(q.content);
        expect(seen.has(key), `trùng câu: ${q.content}`).toBe(false);
        seen.add(key);
      }
    });

    it("mỗi câu: 4 phương án khác nhau, đúng 1 đáp án, có lời giải", () => {
      for (const q of topic.questions) {
        expect(q.options, q.content).toHaveLength(4);
        for (const o of q.options) expect(o.trim(), q.content).not.toBe("");
        expect(new Set(q.options.map(squash)).size, `phương án trùng: ${q.content}`).toBe(4);
        expect([0, 1, 2, 3]).toContain(q.correct);
        expect(q.explanation.trim(), q.content).not.toBe("");
      }
    });

    it("mỗi câu qua được luật kiểm tra của form soạn câu hỏi", () => {
      for (const q of topic.questions) {
        const result = parseQuestionForm(practiceQuestionToFormData(q, "subject-id", topic.topic));
        expect(result.ok, `${q.content}\n${JSON.stringify(result.ok ? null : result.errors)}`).toBe(true);
      }
    });

    it("công thức dựng KaTeX không lỗi", () => {
      for (const q of topic.questions) {
        for (const text of [q.content, ...q.options, q.explanation]) {
          expect(renderMathToHtml(text), text).not.toContain("katex-error");
          // Ký tự điều khiển (như tab) thường do dấu \t trong công thức bị hỏng khi soạn.
          expect(text, text).not.toMatch(/[\u0000-\u0009\u000B-\u001F]/);
        }
      }
    });
  });
});
