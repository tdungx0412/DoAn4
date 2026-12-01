# Kho đề luyện tập – Kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Học sinh đăng nhập là thấy kho đề luyện tập có sẵn: 9 môn × 2 chủ đề, mỗi đề 40 câu chọn 1 trong 4 đáp án.

**Architecture:** Kho đề là các `Assignment` có `isPublic = true`, `classId = null`, thuộc tài khoản `kho.de@demo.local`. Làm bài, chấm, xem lại dùng lại nguyên lõi hiện có. Nội dung câu hỏi là dữ liệu TypeScript trong `src/lib/practice-data/` (để Vitest kiểm được), được nạp bằng script `prisma/practice.ts`.

**Tech Stack:** Next.js 16 App Router, Prisma 7 + MySQL, Vitest, Tailwind 4, KaTeX (dựng ở máy chủ).

**Spec:** `docs/superpowers/specs/2026-12-01-kho-de-luyen-tap-design.md`

## Global Constraints

- Mỗi đề **≥ 40 câu**, tất cả `SINGLE_CHOICE`, **đúng 4 phương án**, **đúng 1 đáp án đúng**, có `explanation` và `level`.
- 9 môn đúng tên trong `prisma/seed.ts`, mỗi môn đúng 2 chủ đề theo bảng mục 5.6 của spec.
- Điểm mỗi câu `0.25` (tổng 10). `durationMin`: Toán `90`, môn khác `50`. `maxAttempts = 20`, `showAnswers = "AFTER_SUBMIT"`, `shuffleOptions = true`, `shuffleQuestions = false`, `openAt`/`closeAt` = `null`.
- Script chỉ tạo/xóa dữ liệu của `kho.de@demo.local`; từ chối chạy khi `NODE_ENV=production`; không `deleteMany({})` không lọc.
- Không bao giờ chọn `Option.isCorrect` hay `correctText` trong truy vấn của trang kho đề.
- Bài giao thường (không công khai) giữ nguyên quy tắc xem đáp án cũ.
- Chữ hiển thị tiếng Việt; tên biến/hàm/file tiếng Anh. Trang mới có `id="main"`.
- Sau mỗi task: `npm run lint`, `npm run typecheck`, `npm test` đều sạch.

## Review Focus

1. Bài giao **thường** `AFTER_SUBMIT` còn lượt → vẫn ẩn đáp án (không được hở do nhánh mới). Test ở Task 2.
2. Học sinh đã dùng hết 20 lượt → thẻ đề hiện "Đã hết lượt", không hiện nút dẫn tới lỗi. Test ở Task 5.
3. `?mon=` không hợp lệ / không có đề → rơi về môn đầu tiên, không lỗi, không trang trắng. Test ở Task 5.
4. Có lượt đang làm dở → nút ghi "Làm tiếp" (không mở lượt mới). Test ở Task 5.
5. Chạy `db:practice` hai lần liên tiếp, hoặc `db:demo` sau đó → vẫn đúng 18 đề, không trùng. Kiểm ở Task 4 và Task 15.

---

### Task 1: CSDL – `Exam.topic`, `Assignment.isPublic`

**Files:**
- Modify: `prisma/schema.prisma` (model `Exam`, model `Assignment`)
- Create: migration do `prisma migrate dev` sinh

**Interfaces:**
- Produces: `Exam.topic: string | null`, `Assignment.isPublic: boolean` (mặc định `false`), index `@@index([isPublic, isActive])` trên `Assignment`.

- [ ] **Step 1:** Thêm `topic String?` vào `Exam`; `isPublic Boolean @default(false)` và `@@index([isPublic, isActive])` vào `Assignment`, có comment tiếng Việt: "Đề luyện tập công khai: luôn classId = null, ai đăng nhập học sinh cũng làm được."
- [ ] **Step 2:** Chạy `npx prisma migrate dev --name practice_library`. Kỳ vọng: migration mới được tạo, client sinh lại không lỗi.
- [ ] **Step 3:** `npm run typecheck && npm test`. Kỳ vọng: PASS (chưa đổi hành vi).
- [ ] **Step 4:** Commit `feat: them chu de cho de va co cong khai cho bai giao`.

### Task 2: Quy tắc xem đáp án cho đề công khai

**Files:**
- Modify: `src/lib/answer-visibility.ts`, `src/lib/results.ts:20-46`
- Test: `src/lib/review.test.ts` (khối `describe("answersVisibility")`)

**Interfaces:**
- Produces: `answersVisibility(mode, status, attemptsLeft, isPublic = false): AnswersVisibility`; `canRevealAnswers(mode, status, attemptsLeft, isPublic = false): boolean`.

- [ ] **Step 1: Viết test thất bại**

```ts
it("đề luyện tập công khai: AFTER_SUBMIT hiện đáp án ngay dù còn lượt", () => {
  expect(answersVisibility("AFTER_SUBMIT", "OPEN", 19, true)).toEqual({ kind: "available" });
});
it("bài giao thường còn lượt vẫn phải đợi hết lượt", () => {
  expect(answersVisibility("AFTER_SUBMIT", "OPEN", 1, false)).toEqual({ kind: "after_last_attempt", attemptsLeft: 1 });
});
it("isPublic không mở khóa NEVER và AFTER_CLOSE", () => {
  expect(answersVisibility("NEVER", "OPEN", 5, true)).toEqual({ kind: "never" });
  expect(answersVisibility("AFTER_CLOSE", "OPEN", 5, true)).toEqual({ kind: "after_close" });
});
```

- [ ] **Step 2:** `npx vitest run src/lib/review.test.ts` → FAIL ở test đầu.
- [ ] **Step 3:** Thêm tham số `isPublic = false`; chỉ nhánh `AFTER_SUBMIT` trả `available` khi `isPublic`. Cập nhật comment đầu hàm (vì sao luyện tập được xem ngay). Trong `results.ts`: thêm `isPublic: true` vào `attemptSelect.assignment.select`, thêm `isPublic: boolean` vào `AttemptForVisibility`, truyền vào `answersVisibility`.
- [ ] **Step 4:** `npm test` → PASS toàn bộ (test cũ không đổi).
- [ ] **Step 5:** Commit `feat: de luyen tap cong khai hien dap an sau moi lan nop`.

### Task 3: Khung dữ liệu kho đề và test kiểm nội dung

**Files:**
- Create: `src/lib/practice-data/types.ts`, `src/lib/practice-data/index.ts`, `src/lib/practice-data/to-form-data.ts`
- Test: `src/lib/practice-data/practice-data.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // types.ts
  export type PracticeQuestion = { content: string; options: [string, string, string, string]; correct: 0 | 1 | 2 | 3; explanation: string; level: QuestionLevel };
  export type PracticeTopic = { topic: string; title: string; questions: PracticeQuestion[] };
  export type PracticeSubject = { subject: string; durationMin: number; topics: [PracticeTopic, PracticeTopic] };
  // index.ts
  export const PRACTICE_SUBJECTS: PracticeSubject[]; // thêm dần từng môn ở Task 4, 8–15
  export const PRACTICE_POINTS_PER_QUESTION = 0.25;
  export const PRACTICE_MIN_QUESTIONS = 40;
  // to-form-data.ts
  export function practiceQuestionToFormData(q: PracticeQuestion, subjectId: string, topic: string): FormData;
  ```
  `title` của đề: `"<Môn> – <Chủ đề>"`.

- [ ] **Step 1: Viết test** (chạy trên mọi phần tử của `PRACTICE_SUBJECTS`, dùng `describe.each`):
  - tên môn thuộc danh sách 9 môn của `prisma/seed.ts` (sao chép mảng vào test), không trùng môn;
  - `topics.length === 2`, hai `topic` khác nhau;
  - mỗi đề `questions.length >= PRACTICE_MIN_QUESTIONS`;
  - mỗi câu: 4 phương án đã `trim()` khác rỗng và khác nhau, `correct` ∈ {0,1,2,3}, `explanation.trim() !== ""`;
  - không trùng `content` (so sau khi `trim().toLowerCase()`) trong cùng đề;
  - `parseQuestionForm(practiceQuestionToFormData(q, "subj", topic)).ok === true` (dùng `subjectId` giả hợp lệ với schema; nếu schema đòi cuid thì dùng một chuỗi cuid cố định);
  - `renderMathToHtml(text)` của `content`, từng phương án và `explanation` không chứa `"katex-error"`;
  - thêm 1 test: khi `PRACTICE_SUBJECTS` đủ, có đúng 9 môn (đánh dấu `it.todo` cho đến Task 15, đổi thành `it` ở Task 15).
- [ ] **Step 2:** Implement `practiceQuestionToFormData`: các trường `subjectId`, `type="SINGLE_CHOICE"`, `content`, `level`, `topic`, `explanation`, `option_A..D`, `correct` = nhãn A–D (cùng tên trường như `question-import.ts:156-166`). `PRACTICE_SUBJECTS = []`.
- [ ] **Step 3:** `npm test` → PASS (mảng rỗng, test lặp không có phần tử).
- [ ] **Step 4:** Commit `test: khung du lieu va kiem tra noi dung kho de`.

### Task 4: Nội dung môn Toán + script nạp kho đề

**Files:**
- Create: `src/lib/practice-data/toan.ts`, `prisma/practice-seed.ts`, `prisma/practice.ts`
- Modify: `src/lib/practice-data/index.ts`, `package.json` (scripts), `prisma/demo.ts` (cuối `main`)

**Interfaces:**
- Consumes: `PRACTICE_SUBJECTS`, `PRACTICE_POINTS_PER_QUESTION` (seed tạo thẳng bằng Prisma; nội dung đã được test Task 3 kiểm qua `parseQuestionForm`), `generateCode()` từ `src/lib/class-code.ts`, `hashSync` từ `bcryptjs`.
- Produces:
  ```ts
  // prisma/practice-seed.ts
  export const PRACTICE_OWNER_EMAIL = "kho.de@demo.local";
  export async function clearPractice(): Promise<void>;
  export async function seedPractice(password: string): Promise<{ exams: number; questions: number }>;
  ```

- [ ] **Step 1:** Soạn `toan.ts`: `durationMin: 90`, 2 chủ đề ("Ứng dụng đạo hàm và khảo sát hàm số", "Nguyên hàm và tích phân"), mỗi chủ đề 40 câu, mức độ ≈ 16/12/8/4 (NB/TH/VD/VDC), công thức trong `$...$`. Thêm vào `PRACTICE_SUBJECTS`.
- [ ] **Step 2:** `npx vitest run src/lib/practice-data` → PASS.
- [ ] **Step 3:** Rà từng câu: tự giải lại, kiểm đáp án đúng duy nhất, lời giải khớp. Sửa nếu sai.
- [ ] **Step 4:** Viết `practice-seed.ts`:
  - `clearPractice`: tìm user theo `PRACTICE_OWNER_EMAIL`; nếu có thì xóa theo thứ tự như `cleanup()` của `demo.ts` (attempt của assignment thuộc đề của user → assignment → exam → question) rồi xóa user.
  - `seedPractice`: gọi `clearPractice`, tạo user vai trò `TEACHER` tên "Kho đề luyện tập"; với mỗi môn tìm `Subject` theo tên (thiếu thì ném lỗi "Chạy npm run db:seed trước"); mỗi chủ đề: tạo câu hỏi (`topic`, options nhãn A–D) → `Exam` (`title`, `topic`, `points = 0.25`, `position` từ 1) → `Assignment` theo Global Constraints với `code: generateCode()` (thử lại khi trùng P2002, như `actions/assignments.ts`).
  - `practice.ts`: chặn `NODE_ENV=production`; `--clear` thì chỉ `clearPractice`; ngược lại `seedPractice(DEMO_PASSWORD)` và in số đề/số câu. **Không** import `prisma/demo.ts` (file đó tự chạy `main()`): khai báo lại hằng mật khẩu `"Demo@12345"`.
  - `package.json`: `"db:practice": "tsx --conditions=react-server prisma/practice.ts"`, `"db:practice:clear": "... --clear"`.
  - `demo.ts`: cuối `main()` gọi `await seedPractice(DEMO_PASSWORD)` và in thêm 1 dòng "Kho đề luyện tập: …".
- [ ] **Step 5:** Chạy `npm run db:practice` hai lần. Kỳ vọng lần nào cũng in `2 đề, 80 câu`; kiểm bằng script nhỏ trong scratchpad: `db.assignment.count({ where: { isPublic: true } }) === 2`.
- [ ] **Step 6:** lint, typecheck, test → sạch. Commit `feat: noi dung Toan va script nap kho de luyen tap`.

### Task 5: Truy vấn kho đề cho học sinh

**Files:**
- Create: `src/lib/practice-catalog.ts` (hàm thuần), `src/lib/practice.ts` (`server-only`, truy vấn)
- Test: `src/lib/practice-catalog.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // practice-catalog.ts
  export type PracticeExamRow = { assignmentId: string; subjectId: string; topic: string | null; title: string; questionCount: number; durationMin: number; maxAttempts: number };
  export type StudentAttemptRow = { assignmentId: string; status: "IN_PROGRESS" | "SUBMITTED"; score: number | null };
  export type PracticeExamCard = PracticeExamRow & { attemptsUsed: number; bestScore: number | null; inProgress: boolean; attemptsLeft: number };
  export type PracticeTopicGroup = { topic: string; exams: PracticeExamCard[] };
  export function pickSubject(subjectIds: readonly string[], requested: string | undefined): string | null;
  export function buildPracticeCatalog(exams: readonly PracticeExamRow[], attempts: readonly StudentAttemptRow[], subjectId: string): PracticeTopicGroup[];
  // practice.ts
  export async function getPracticeCatalog(studentId: string, requestedSubjectId?: string): Promise<{
    subjects: { id: string; name: string; examCount: number }[];
    selectedSubjectId: string | null;
    topics: PracticeTopicGroup[];
  }>;
  ```

- [ ] **Step 1: Viết test thất bại**

```ts
it("pickSubject: id lạ hoặc thiếu thì lấy môn đầu", () => {
  expect(pickSubject(["a", "b"], "zzz")).toBe("a");
  expect(pickSubject(["a", "b"], undefined)).toBe("a");
  expect(pickSubject(["a", "b"], "b")).toBe("b");
  expect(pickSubject([], "a")).toBeNull();
});
it("bestScore lấy điểm cao nhất của lượt đã nộp, bỏ lượt đang làm", () => { /* 2 lượt 6.5 và 8.25 + 1 IN_PROGRESS → bestScore 8.25, attemptsUsed 3, inProgress true */ });
it("chưa làm: bestScore null, attemptsUsed 0, attemptsLeft = maxAttempts", () => { /* ... */ });
it("đã dùng hết 20 lượt: attemptsLeft 0", () => { /* 20 lượt SUBMITTED → attemptsLeft 0 */ });
it("nhóm theo topic, giữ thứ tự xuất hiện; topic null vào nhóm 'Khác'", () => { /* ... */ });
it("chỉ lấy đề của subjectId được chọn", () => { /* ... */ });
```

- [ ] **Step 2:** `npx vitest run src/lib/practice-catalog.test.ts` → FAIL (chưa có hàm).
- [ ] **Step 3:** Implement hàm thuần. `getPracticeCatalog`: một truy vấn `assignment.findMany({ where: { isPublic: true, isActive: true, classId: null }, select: { id, durationMin, maxAttempts, exam: { select: { subjectId, topic, title, subject: { select: { name } }, _count: { select: { questions: true } } } } } })`; một truy vấn `attempt.findMany({ where: { studentId, assignmentId: { in: ids } }, select: { assignmentId, status, score } })`; môn sắp theo thứ tự trong `PRACTICE_SUBJECTS` rồi theo tên. Không chọn `Option`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: truy van kho de luyen tap cho hoc sinh`.

### Task 6: Trang `/student/practice`, thanh điều hướng, ô trên trang chủ

**Files:**
- Create: `src/app/student/practice/page.tsx`
- Modify: `src/components/app-header.tsx:17-19`, `src/app/student/page.tsx`

**Interfaces:**
- Consumes: `getPracticeCatalog`, `requireRole("STUDENT")` từ `dal.ts`, `StartAttemptForm({ assignmentId, label })`.

- [ ] **Step 1:** Trang server component, `searchParams.mon` (Next 16: `searchParams` là Promise, đọc docs trong `node_modules/next/dist/docs/` trước). Bố cục theo mục 5.4 spec: tiêu đề "Kho đề luyện tập", hàng `Link` chọn môn (`aria-current` cho môn đang chọn), mỗi chủ đề một `h2`, mỗi đề một thẻ: "40 câu · 90 phút", "Đã làm N lần · Cao nhất x" (định dạng điểm như trang kết quả, dùng `format.ts`), nút `StartAttemptForm` với nhãn `"Làm tiếp"` nếu `inProgress`, `"Làm bài"` nếu còn lượt, còn hết lượt thì chữ "Đã hết lượt" không có nút. Không có đề nào → thông báo "Chưa có đề luyện tập." Thêm `id="main"`.
- [ ] **Step 2:** Thêm `{ href: "/student/practice", label: "Luyện tập" }` vào nav học sinh (sau "Tổng quan"). Trên `/student` thêm ô "Kho đề luyện tập – N đề theo 9 môn" dẫn tới trang (N lấy từ `getPracticeCatalog` hoặc một hàm đếm trong `dashboard.ts`).
- [ ] **Step 3:** `npm run dev`, đăng nhập `hs01@demo.local`: mở `/student/practice`, `?mon=abc`, bấm "Làm bài", nộp, mở xem lại: thấy đáp án và lời giải. Quay lại trang: "Đã làm 1 lần · Cao nhất …". Đăng nhập giáo viên vào `/student/practice` → bị chuyển hướng. Kiểm 375px bằng iframe `srcdoc`.
- [ ] **Step 4:** lint, typecheck, test, `npm run build` → sạch. Commit `feat: trang kho de luyen tap cho hoc sinh`.

### Task 7–14: Nội dung 8 môn còn lại (mỗi môn một task, cùng mẫu)

| Task | File | `durationMin` | Chủ đề 1 | Chủ đề 2 |
|---|---|---|---|---|
| 7 | `vat-li.ts` | 50 | Vật lí nhiệt và khí lí tưởng | Từ trường và cảm ứng điện từ |
| 8 | `hoa-hoc.ts` | 50 | Ester – Lipid và Carbohydrate | Đại cương về kim loại |
| 9 | `sinh-hoc.ts` | 50 | Cơ sở phân tử của di truyền | Quy luật di truyền |
| 10 | `tieng-anh.ts` | 50 | Ngữ pháp (thì, câu bị động, mệnh đề quan hệ) | Từ vựng, phát âm và đọc hiểu ngắn |
| 11 | `lich-su.ts` | 50 | Trật tự thế giới sau Chiến tranh lạnh và ASEAN | Cách mạng tháng Tám và kháng chiến chống Pháp (1945–1954) |
| 12 | `dia-li.ts` | 50 | Địa lí tự nhiên Việt Nam | Dân cư và các ngành kinh tế Việt Nam |
| 13 | `gdktpl.ts` | 50 | Tăng trưởng, phát triển kinh tế và hội nhập | Quyền và nghĩa vụ của công dân |
| 14 | `tin-hoc.ts` | 50 | Mạng máy tính và Internet | Tạo trang web với HTML và CSS |

Mỗi task:
- [ ] **Step 1:** Soạn file trong `src/lib/practice-data/`, 2 × 40 câu, mức độ ≈ 16/12/8/4, thêm vào `PRACTICE_SUBJECTS`. Tiếng Anh: câu hỏi và phương án bằng tiếng Anh, lời giải bằng tiếng Việt. Tin học: mã HTML/CSS để trong `` `...` `` (không dùng `$`). Môn có ký hiệu `$` thật (tiền tệ) phải tránh để không bị hiểu là công thức.
- [ ] **Step 2:** `npx vitest run src/lib/practice-data` → PASS.
- [ ] **Step 3:** Rà từng câu: đáp án đúng duy nhất, phương án nhiễu hợp lí, sự kiện/số liệu chính xác, lời giải khớp. Câu tính toán (Lí, Hóa, Sinh) tự tính lại.
- [ ] **Step 4:** `npm run db:practice` → in đúng số đề tăng thêm 2.
- [ ] **Step 5:** Commit `feat: noi dung kho de mon <Môn>`.

### Task 15: Hoàn thiện và kiểm tra cuối

**Files:**
- Modify: `src/lib/practice-data/practice-data.test.ts` (đổi `it.todo` thành `it`), `CLAUDE.md` (mục Cấu trúc chính và Lệnh thường dùng), `docs/05-chuan-bi-bao-ve.md` (thêm bước demo kho đề), `README.md` nếu có phần lệnh.

- [ ] **Step 1:** Bật test "đủ 9 môn". `npm test` → PASS.
- [ ] **Step 2:** `npm run db:demo` rồi `npm run db:practice`. Kiểm: `assignment.count({ where: { isPublic: true } }) === 18`, tổng câu của `kho.de@demo.local` = 720; chạy `npm run db:demo:clear` → 0 đề công khai, bảng môn học còn nguyên 9 dòng.
- [ ] **Step 3:** Cập nhật `CLAUDE.md`: dòng "Kho đề luyện tập: `practice-data/`, `practice-catalog.ts`, `practice.ts`, `prisma/practice-seed.ts`; đề công khai = `Assignment.isPublic` + `classId = null`, xem đáp án ngay sau khi nộp (nhánh riêng trong `answer-visibility.ts`)" và hai lệnh `db:practice`, `db:practice:clear`.
- [ ] **Step 4:** `npm run lint && npm run typecheck && npm test && npm run build` → sạch.
- [ ] **Step 5:** Commit `docs: cap nhat tai lieu kho de luyen tap`.
