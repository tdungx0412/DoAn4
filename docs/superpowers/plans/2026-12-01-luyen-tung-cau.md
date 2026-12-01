# Luyện từng câu – Kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Học sinh đã nộp một đề luyện tập được ôn từng câu, chọn là biết đúng/sai + lời giải, tiến độ lưu trong CSDL.

**Architecture:** Bảng `PracticeAnswer` (mỗi câu một dòng, khóa duy nhất học sinh–bài–câu). Quy tắc thuần ở `learn-rules.ts`; lõi máy chủ `learn.ts` (nhận `studentId` tường minh để kiểm thử tích hợp được); Server Actions mỏng ở `actions/learn.ts`; trang `/student/practice/[assignmentId]/learn` + client component `PracticeLearner`.

**Tech Stack:** Next.js 16 App Router, Prisma 7 + MySQL, Vitest, Tailwind 4.

**Spec:** `docs/superpowers/specs/2026-12-01-luyen-tung-cau-design.md`

## Global Constraints

- Chỉ đề `isPublic = true`, `classId = null`, `isActive = true`; chỉ khi học sinh có **≥ 1 lượt `SUBMITTED`** trong bài đó.
- Đáp án đúng / lời giải chỉ có trong dữ liệu của câu **đã trả lời**. Câu chưa trả lời đi qua `buildQuestionViews` (danh sách trắng).
- Trả lời một lần là chốt: trùng khóa (P2002) → trả kết quả đã lưu, không ghi đè.
- Không đọc/ghi `Attempt`/`Answer` khi luyện; không ảnh hưởng lượt làm, bảng điểm, bảng xếp hạng.
- Action gọi từ mã trình duyệt **trả về kết quả, không `redirect()`**. Trang học sinh **không import KaTeX** (dùng `MathHtml` + `renderMathToHtml` ở máy chủ).
- Không xáo đáp án (thứ tự theo `label`). Migration đúng hoa thường tên bảng (`migrations.test.ts`).
- Sau mỗi task: `npm run lint`, `npm run typecheck`, `npm test` sạch; task có máy chủ chạy thêm `npm run test:integration`.

## Review Focus

1. Hai tab cùng trả lời một câu gần như đồng thời → một dòng duy nhất, cả hai nhận cùng kết quả. Test ở Task 2 (integration, `Promise.all`).
2. Gửi `raw` rỗng/`null` (bấm "Kiểm tra" khi chưa chọn) → từ chối, không ghi dòng `isCorrect=false`. Test ở Task 2.
3. Đề bị tắt (`isActive=false`) sau khi đã luyện → không trả lời thêm được nhưng thẻ đề vẫn hiện tiến độ cũ. Test ở Task 1 (`learnAccess`) và Task 3 (catalog).
4. Câu hỏi bị gỡ khỏi đề sau khi đã luyện (dòng `PracticeAnswer` mồ côi) → không làm sai tổng `answered/total`. Test ở Task 1 (`summarizeLearn` chỉ đếm câu còn trong đề).
5. Học sinh mở `/student/practice/<id>/learn` của bài giao thường (không công khai) hoặc id rác → trang thông báo, không 500. Kiểm tay ở Task 4.

---

### Task 1: Bảng `PracticeAnswer` và quy tắc thuần

**Files:**
- Modify: `prisma/schema.prisma` (model mới + quan hệ ngược ở `User`, `Assignment`, `Question`), migration mới
- Create: `src/lib/learn-rules.ts`
- Test: `src/lib/learn-rules.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type LearnAccess = "ok" | "not_practice" | "closed" | "need_attempt";
  export function learnAccess(a: { isPublic: boolean; isActive: boolean; classId: string | null }, submittedCount: number): LearnAccess;
  export type LearnSummary = { total: number; answered: number; correct: number; correctRate: number | null; done: boolean };
  export function summarizeLearn(questionIds: readonly string[], answers: readonly { questionId: string; isCorrect: boolean }[]): LearnSummary;
  export function firstUnanswered(questionIds: readonly string[], answeredIds: ReadonlySet<string>): number; // hết câu → 0
  export type FeedbackQuestion = { id: string; type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER"; correctText: string | null; options: { id: string; isCorrect: boolean }[] };
  export type LearnFeedback = { isCorrect: boolean; correctOptionIds: string[]; correctText: string | null };
  export function learnFeedback(q: FeedbackQuestion, answer: { selected: unknown; textAnswer: string | null }): LearnFeedback;
  ```
  `learnFeedback` dùng `gradeQuestion` (points = 1); `correctOptionIds` = id các phương án `isCorrect` (với Đúng/Sai: các ý mang giá trị Đúng); `correctText` chỉ khác null với trả lời ngắn.

- [ ] **Step 1:** Thêm model theo spec §4.1 (cả ba quan hệ `onDelete: Cascade`, comment tiếng Việt); `npx prisma migrate dev --name practice_answer`; sửa tay tên bảng nếu Prisma sinh chữ thường; nếu đã sửa thì cập nhật checksum `_prisma_migrations` (cách đã dùng ở nhánh trước); `npx prisma generate`. `npx vitest run src/lib/migrations.test.ts` → PASS.
- [ ] **Step 2: Test thất bại** (`learn-rules.test.ts`):
  - `learnAccess`: `{isPublic:false}` → `not_practice`; `{isPublic:true, classId:"c"}` → `not_practice`; `isActive:false` → `closed`; `submittedCount 0` → `need_attempt`; đủ điều kiện → `ok`; thứ tự ưu tiên: không công khai thắng mọi thứ, rồi `closed`, rồi `need_attempt`.
  - `summarizeLearn`: 0 câu → `{ total:0, answered:0, correct:0, correctRate:null, done:false }`; 40 câu, 12 trả lời, 9 đúng → `correctRate 0.75`, `done false`; trả lời đủ → `done true`; **dòng trả lời của câu không còn trong đề bị bỏ qua**.
  - `firstUnanswered`: `["a","b","c"]` với `{a}` → 1; với `{a,b,c}` → 0; với `{}` → 0.
  - `learnFeedback`: chọn 1 đúng/sai, `correctOptionIds` là đáp án đúng; Đúng/Sai đủ 4 ý đúng → `isCorrect true`, sai 1 ý → `false`; trả lời ngắn `"7,77"` với `correctText "7.77"` → đúng, `correctText` trả về `"7.77"`.
- [ ] **Step 3:** `npx vitest run src/lib/learn-rules.test.ts` → FAIL (chưa có module).
- [ ] **Step 4:** Implement.
- [ ] **Step 5:** Test PASS; lint, typecheck, `npm test` sạch. Commit `feat: bang PracticeAnswer va quy tac luyen tung cau`.

### Task 2: Lõi máy chủ, Server Actions, kiểm thử tích hợp

**Files:**
- Create: `src/lib/learn.ts` (`server-only`), `src/app/actions/learn.ts` (`"use server"`)
- Modify: `scripts/integration.ts` (mục "== 12. Luyện từng câu")

**Interfaces:**
- Consumes: Task 1; `buildQuestionViews` (`attempt-view.ts`, gọi với `order = null`, `shuffleOptions = false`, `attemptId = ""`), `parseAnswerInput` (`answer-validate.ts`), `renderMathToHtml` (`math-html.ts`).
- Produces:
  ```ts
  // learn.ts
  export type LearnResult = LearnFeedback & { yourAnswer: { selected: unknown; textAnswer: string | null }; explanationHtml: string | null };
  export type LearnQuestion = ViewQuestion & { result: LearnResult | null };
  export type LearnSession =
    | { kind: "ok"; assignmentId: string; title: string; questions: LearnQuestion[]; startIndex: number; summary: LearnSummary }
    | { kind: "denied"; reason: Exclude<LearnAccess, "ok"> | "not_found" };
  export type AnswerOutcome = { ok: true; questionId: string; result: LearnResult; summary: LearnSummary } | { ok: false; message: string };
  export async function getLearnSession(studentId: string, assignmentId: string): Promise<LearnSession>;
  export async function answerPracticeQuestion(studentId: string, assignmentId: string, questionId: string, raw: unknown): Promise<AnswerOutcome>;
  export async function resetLearnProgress(studentId: string, assignmentId: string): Promise<void>;
  // actions/learn.ts — bọc requireRole("STUDENT"), trả nguyên kết quả, KHÔNG redirect
  export async function answerPracticeQuestionAction(assignmentId: string, questionId: string, raw: unknown): Promise<AnswerOutcome>;
  export async function resetLearnProgressAction(assignmentId: string): Promise<{ ok: boolean }>;
  ```
  Thông báo lỗi (tiếng Việt): `need_attempt` → "Hãy làm bài một lần trước khi luyện từng câu."; `closed` → "Đề này đang tạm đóng."; câu không thuộc đề / dữ liệu sai → "Câu trả lời không hợp lệ."; rỗng → "Hãy chọn đáp án trước khi kiểm tra.".

- [ ] **Step 1: Viết mục 12 integration** (dùng `A1`, `exam`, `q1..q4` sẵn có; đặt `A1.isPublic = true` ở đầu mục, trả lại `false` ở cuối; học sinh "chưa nộp" là `s6` — mục 11 cho `s6` bắt đầu A1 mà không nộp; kiểm bằng `check` rằng `s6` có 0 lượt SUBMITTED trong A1 trước khi dùng):
  - `s6` (chưa có lượt SUBMITTED) → `getLearnSession` là `denied/need_attempt`, `answerPracticeQuestion` là `ok:false`;
  - `s1` (đã nộp) → phiên `ok`, `JSON.stringify(session)` **không chứa** `"isCorrect"` của câu chưa trả lời (kiểm: mọi `questions[i].result === null` và chuỗi JSON không có `SECRET-EXPL`);
  - `s1` trả lời `q1` đúng (`idOf(q1,"B")`) → `ok`, `isCorrect true`, `correctOptionIds` chỉ là id của B, `explanationHtml` có; phiên mới: chỉ `q1` có `result`, các câu khác vẫn `null`;
  - trả lời lại `q1` bằng đáp án sai → vẫn `isCorrect true` (giữ lần đầu), chỉ 1 dòng `PracticeAnswer`;
  - hai lời gọi song song cho `q4` (`Promise.all`) → 1 dòng, hai kết quả giống nhau;
  - `raw` rỗng (`""`/`null`) → `ok:false`, không có dòng mới;
  - `qOther` (không thuộc đề) → `ok:false`;
  - số `Attempt` của `s1` trong `A1` trước và sau khi luyện bằng nhau; `getLeaderboardForStudent(s1, A1)` trước/sau bằng nhau (so `JSON.stringify`);
  - `s3` (đã nộp) không thấy kết quả của `s1` (phiên của `s3` mọi `result` null); `resetLearnProgress(s3, A1)` không xóa dòng của `s1`; `resetLearnProgress(s1, A1)` → `s1` còn 0 dòng;
  - `A1.isActive=false` → `denied/closed` (trả lại `true` sau đó).
- [ ] **Step 2:** `npm run test:integration` → lỗi (chưa có module).
- [ ] **Step 3:** Implement `learn.ts`: truy vấn bài (`isPublic, isActive, classId, examId, exam.title`) → đếm lượt SUBMITTED → `learnAccess`; câu hỏi theo `examQuestion.position` (select đủ cho `buildQuestionViews` + `isCorrect`, `correctText`, `explanation` dùng riêng cho câu đã trả lời); `answerPracticeQuestion`: kiểm quyền → `examQuestion.findUnique` → `parseAnswerInput`; `selected === null && textAnswer === null` → lỗi rỗng; `learnFeedback` → `practiceAnswer.create`; bắt P2002 → đọc dòng cũ, dựng lại kết quả từ dòng đó. Actions mỏng.
- [ ] **Step 4:** `npm run test:integration` → đạt toàn bộ; lint, typecheck, `npm test` sạch.
- [ ] **Step 5:** Commit `feat: lo may chu luyen tung cau co kiem quyen`.

### Task 3: Thẻ đề trong kho luyện tập

**Files:**
- Modify: `src/lib/practice-catalog.ts`, `src/lib/practice.ts`, `src/app/student/practice/page.tsx`
- Test: `src/lib/practice-catalog.test.ts`

**Interfaces:**
- Produces: `PracticeExamCard` thêm `canLearn: boolean` (có lượt SUBMITTED) và `learn: { answered: number; correct: number } | null` (null khi chưa luyện câu nào); `buildPracticeCatalog(exams, attempts, subjectId, now, learnCounts?: ReadonlyMap<string, { answered: number; correct: number }>)` (tham số mới tùy chọn, mặc định rỗng — test cũ không đổi).

- [ ] **Step 1: Test thất bại:** "chưa nộp lần nào thì canLearn false"; "đã nộp thì canLearn true"; "learnCounts gắn đúng đề, đề không có thì learn null"; "đề bị tắt vẫn giữ learn" (không lọc theo isActive ở hàm thuần).
- [ ] **Step 2:** `npx vitest run src/lib/practice-catalog.test.ts` → FAIL.
- [ ] **Step 3:** Implement; `practice.ts` thêm `practiceAnswer.groupBy({ by: ["assignmentId", "isCorrect"], where: { studentId, assignmentId: { in: ids } }, _count: true })` → map. Trang: dưới nút "Làm bài", nếu `canLearn` thì `Link` `btnSecondary` "Luyện từng câu" (hoặc "Luyện tiếp" khi `learn` có và chưa đủ câu) tới `/student/practice/{id}/learn` + dòng "Đã luyện {answered}/{questionCount} · đúng {round(correct/answered*100)}%"; nếu chưa `canLearn`: dòng nhỏ "Làm bài một lần để mở chế độ luyện từng câu.".
- [ ] **Step 4:** Test PASS; lint, typecheck, `npm test` sạch. Commit `feat: the de hien tien do luyen tung cau`.

### Task 4: Trang luyện từng câu

**Files:**
- Create: `src/app/student/practice/[assignmentId]/learn/page.tsx`, `src/components/practice-learner.tsx` (`"use client"`)

**Interfaces:**
- Consumes: `getLearnSession`, `LearnSession`, `LearnQuestion`, `answerPracticeQuestionAction`, `resetLearnProgressAction` (Task 2); `MathHtml` (`components/math-html.tsx`).
- Produces: `export function PracticeLearner({ session }: { session: Extract<LearnSession, { kind: "ok" }> })`.

- [ ] **Step 1:** Trang server: `requireRole("STUDENT")`, `getLearnSession`; `denied` → `card` thông báo theo lý do (dùng đúng thông báo Task 2, `not_found`/`not_practice` → "Không tìm thấy đề luyện tập.") + link "Về kho đề luyện tập"; `ok` → tiêu đề + `PracticeLearner`. Có `id="main"`, `metadata.title` "Luyện từng câu | Luyện thi THPT".
- [ ] **Step 2:** `PracticeLearner`: state `index` (bắt đầu `startIndex`), `results` (map questionId→LearnResult, khởi tạo từ session), `summary`, `pending`, `error`. Thanh tiến độ "Câu {i+1}/{n} · Đã làm {answered} · Đúng {correct}" + thanh `<progress>`/div. Câu chọn 1: bấm phương án → gọi action ngay; Đúng/Sai: 4 ý chọn Đúng/Sai + nút "Kiểm tra"; trả lời ngắn: ô nhập + "Kiểm tra". Có kết quả: khóa lựa chọn, tô xanh phương án đúng, tô đỏ phương án mình chọn nếu sai, dòng "✔ Chính xác!" / "✘ Chưa đúng." + `MathHtml` lời giải. Nút "← Câu trước" / "Câu tiếp →"; câu cuối đã làm và `summary.done` → khối tổng kết "Bạn đúng {correct}/{total} câu ({%})". Nút "Luyện lại từ đầu" (xác nhận `window.confirm`) → `resetLearnProgressAction` → `router.refresh()` và về câu 1. Lỗi action → hiện `error` (role="alert"), không mất lựa chọn.
- [ ] **Step 3:** Kiểm tay (sau `npm run db:demo`): hs01 vào kho đề → đề Toán "Ứng dụng đạo hàm…" có nút luyện; trả lời 2 câu (1 đúng 1 sai) thấy màu và lời giải; tải lại trang vẫn giữ và mở đúng câu chưa làm; "Luyện lại từ đầu" xóa; đề hs01 chưa làm hiện dòng "Làm bài một lần…"; mở `/student/practice/<id bài BAKT22>/learn` → thông báo, không 500; 375px không tràn. Kiểm bằng `read_network_requests`/xem nguồn trang: HTML ban đầu không có lời giải câu chưa làm.
- [ ] **Step 4:** lint, typecheck, `npm test`, `npm run build` sạch. Commit `feat: trang luyen tung cau`.

### Task 5: Dữ liệu demo và tài liệu

**Files:**
- Modify: `prisma/demo.ts`, `CLAUDE.md`, `docs/04-trang-thai-va-kich-ban-demo.md`, `docs/05-chuan-bi-bao-ve.md`

- [ ] **Step 1:** `demo.ts`: sau phần bảng xếp hạng, gọi `answerPracticeQuestion` (lõi `learn.ts`) cho hs01 trên `lbAssignment` 10 câu đầu (8 câu chọn đáp án đúng, 2 câu chọn sai, chọn theo `isCorrect` đọc từ CSDL). Lọc đề luyện tập theo chủ `kho.de` (`exam: { owner: { email: PRACTICE_OWNER_EMAIL } }`) — sửa luôn điểm nhỏ đã hoãn ở nhánh trước. Log 1 dòng.
- [ ] **Step 2:** `npm run db:demo` hai lần liên tiếp không lỗi; thẻ đề của hs01 hiện "Đã luyện 10/40 · đúng 80%".
- [ ] **Step 3:** Tài liệu: `CLAUDE.md` (cấu trúc `learn-rules.ts`, `learn.ts`, `actions/learn.ts`, bảng `PracticeAnswer`, quy tắc mở sau 1 lần nộp, chốt câu trả lời đầu); `docs/04` (phần mở rộng: luyện từng câu đã làm; kịch bản demo B thêm bước luyện từng câu; câu hỏi hội đồng "luyện từng câu có làm lộ đáp án/gian lận bảng xếp hạng không?"; cập nhật số test); `docs/05` (checklist: hs01 luyện tiếp từ câu 11; cập nhật số test cũ 293/88).
- [ ] **Step 4:** lint, typecheck, `npm test`, `npm run test:integration`, `npm run build` sạch. Commit `docs: luyen tung cau trong du lieu demo va tai lieu`.
