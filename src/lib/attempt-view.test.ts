import { describe, expect, it } from "vitest";
import { buildQuestionViews } from "./attempt-view";

const mkRow = (id: string, type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER" = "SINGLE_CHOICE") => ({
  points: 2,
  question: {
    id,
    type,
    content: `Nội dung ${id}`,
    imageUrl: null,
    options: ["A", "B", "C", "D"].map((l) => ({ id: `${id}-${l}`, label: l, content: `Đáp án ${l}` })),
  },
});

describe("buildQuestionViews", () => {
  const rows = [mkRow("q1"), mkRow("q2"), mkRow("q3")];

  it("sắp theo thứ tự đã lưu của lượt làm", () => {
    const v = buildQuestionViews(rows, ["q3", "q1", "q2"], false, "att1");
    expect(v.map((q) => q.id)).toEqual(["q3", "q1", "q2"]);
  });
  it("câu thiếu trong thứ tự đã lưu vẫn hiện (đặt cuối), id lạ trong thứ tự bị bỏ", () => {
    expect(buildQuestionViews(rows, ["q2", "zzz"], false, "att1").map((q) => q.id)).toEqual(["q2", "q1", "q3"]);
    expect(buildQuestionViews(rows, null, false, "att1").map((q) => q.id)).toEqual(["q1", "q2", "q3"]);
  });
  it("không xáo đáp án thì giữ nguyên thứ tự và nhãn", () => {
    const [q] = buildQuestionViews(rows, ["q1"], false, "att1");
    expect(q.options.map((o) => o.label)).toEqual(["A", "B", "C", "D"]);
    expect(q.options.map((o) => o.id)).toEqual(["q1-A", "q1-B", "q1-C", "q1-D"]);
  });
  it("xáo đáp án: cùng lượt làm luôn ra cùng thứ tự, nhãn đánh lại A-D theo vị trí, id không đổi", () => {
    const a = buildQuestionViews(rows, null, true, "att1")[0];
    const b = buildQuestionViews(rows, null, true, "att1")[0];
    expect(a.options).toEqual(b.options);
    expect(a.options.map((o) => o.label)).toEqual(["A", "B", "C", "D"]);
    expect([...a.options.map((o) => o.id)].sort()).toEqual(["q1-A", "q1-B", "q1-C", "q1-D"]);
    // nội dung vẫn đi kèm đúng id
    for (const o of a.options) expect(o.contentHtml).toBe(`Đáp án ${o.id.slice(-1)}`);
  });
  it("không gửi chữ gốc thừa xuống trình duyệt (chỉ contentHtml)", () => {
    const v = buildQuestionViews(rows, null, false, "att1")[0];
    expect("content" in v).toBe(false);
    for (const o of v.options) expect("content" in o).toBe(false);
  });
  it("lượt làm khác nhau cho thứ tự đáp án khác nhau", () => {
    const set = new Set(Array.from({ length: 20 }, (_, i) => buildQuestionViews(rows, null, true, `att${i}`)[0].options.map((o) => o.id).join()));
    expect(set.size).toBeGreaterThan(5);
  });
  it("chỉ xáo câu chọn 1, không xáo 4 ý của câu Đúng/Sai", () => {
    const tf = buildQuestionViews([mkRow("t", "TRUE_FALSE")], null, true, "att1")[0];
    expect(tf.options.map((o) => o.id)).toEqual(["t-A", "t-B", "t-C", "t-D"]);
  });

  it("KHÔNG BAO GIỜ chép đáp án đúng hay giải thích, kể cả khi dữ liệu nguồn lỡ chứa chúng", () => {
    const leaky = [
      {
        points: 1,
        question: {
          id: "q1",
          type: "SHORT_ANSWER" as const,
          content: "x",
          imageUrl: null,
          correctText: "BI-MAT-42",
          explanation: "GIAI-THICH-BI-MAT",
          options: [{ id: "o1", label: "A", content: "c", isCorrect: true, secret: "BI-MAT-OPT" }],
        },
      },
    ];
    const json = JSON.stringify(buildQuestionViews(leaky as never, null, false, "att1"));
    for (const forbidden of ["isCorrect", "correctText", "explanation", "BI-MAT-42", "GIAI-THICH", "BI-MAT-OPT", "secret"]) {
      expect(json).not.toContain(forbidden);
    }
  });
});
