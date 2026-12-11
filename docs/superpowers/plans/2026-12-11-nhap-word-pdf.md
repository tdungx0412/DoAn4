# Nhập câu hỏi từ Word và PDF – Kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Giáo viên đưa file đề Word/PDF có sẵn đáp án vào trang Nhập câu hỏi, xem trước, chỉnh đáp án chưa rõ, rồi lưu vào ngân hàng (tùy chọn tạo luôn đề).

**Architecture:** Đọc file thành các đoạn có định dạng (`DocParagraph`), hàm thuần nhận diện câu + đáp án ra `ParsedDocQuestion[]`; bước xác nhận đổi các câu đã chọn thành dòng theo `TEMPLATE_HEADER` và chạy lại `parseImportRows` của luồng Excel, lưu trong một giao dịch (dùng lại câu trùng, tạo đề nếu chọn). Excel giữ nguyên luồng cũ.

**Tech Stack:** Next.js 16 (Server Actions), Prisma 7 + MySQL, Vitest, `jszip` (đọc .docx), `unpdf` (đọc PDF).

**Spec:** `docs/superpowers/specs/2026-12-11-nhap-word-pdf-design.md`

## Global Constraints

- Chỉ câu **chọn 1 đáp án A–D**; Đúng/Sai, trả lời ngắn → cờ `unsupported_type` (chặn).
- Không đoán đáp án: không nguồn nào → `no_answer` (đỏ); các nguồn khác nhau → `answer_conflict` (đỏ).
- Ưu tiên nguồn đáp án: dòng "Đáp án: X" trong câu → bảng đáp án cuối đề → định dạng (chỉ Word).
- Mức cờ: **đỏ** `no_answer`, `answer_conflict`; **chặn** `missing_options`, `unsupported_type`; **vàng** `layout_fixed`, `has_math`, `has_image`, `has_dollar`; **trùng** `duplicate_bank`, `duplicate_file` (tự bỏ tích).
- Xem trước chỉ cho **chọn lại đáp án và bỏ tích**; không sửa chữ.
- `$` trong chữ → `\$` khi đổi sang dòng mẫu; kiểm trùng dùng nội dung đã đổi.
- Câu trùng ngân hàng không tạo lại; đề tạo kèm dùng luôn câu đã có, điểm `distributeEvenly(n, 10)`, tên đề theo `ExamSchema.title` (2–150 ký tự), mặc định tên file bỏ đuôi.
- Lưu "tất cả hoặc không" trong một giao dịch. Tối đa `MAX_IMPORT_ROWS` (500) câu.
- Loại file nhận theo **nội dung**, không theo đuôi. Word/PDF ≤ 4 MB, PDF ≤ 60 trang, `.docx` qua `isSafeZip`; Excel giữ giới hạn 1 MB cũ. `experimental.serverActions.bodySizeLimit: "5mb"`.
- Server Action gọi từ mã trình duyệt **trả kết quả, không `redirect()`**; hết phiên trả `{ needLogin: true }` (kiểu `actions/learn.ts`).
- Chữ hiển thị tiếng Việt; tên biến/hàm/file tiếng Anh. Sau mỗi task: `npm run lint`, `npm run typecheck`, `npm test` sạch; task có máy chủ chạy thêm `npm run test:integration`.

## Review Focus

1. File rác hoặc đổi đuôi (ảnh đổi tên `.docx`, `.docx` đổi tên `.pdf`) → nhận diện theo nội dung, báo lỗi rõ, không 500. Test ở Task 4 (`detectFileKind`).
2. Đề có phần đầu trước "Câu 1" (tên trường, thời gian, "PHẦN I") → bỏ qua, không dính vào câu 1. Test ở Task 2.
3. Bảng đáp án cuối đề không bị nối vào phương án D của câu cuối. Test ở Task 2.
4. Bấm "Nhập" hai lần (hoặc nhập lại cùng file) → lần sau không tạo câu mới (dùng lại câu đã có). Test ở Task 4 (tích hợp).
5. Dòng nối tiếp bắt đầu bằng chữ cái + dấu chấm (ví dụ "D. Ricardo" trong phương án B) → không bị hiểu là phương án. Test ở Task 2.

---

### Task 1: Đọc Word thành các đoạn có định dạng

**Files:**
- Create: `src/lib/doc-import/types.ts`, `src/lib/doc-import/docx-xml.ts` (hàm thuần), `src/lib/doc-import/docx-reader.ts`
- Modify: `package.json` (`jszip` từ `devDependencies` lên `dependencies`, cùng phiên bản)
- Test: `src/lib/doc-import/docx-xml.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // types.ts
  export type RunMarks = { bold: boolean; underline: boolean; color: string | null; highlight: string | null; shading: string | null };
  export type DocRun = { text: string; marks: RunMarks };
  export type DocParagraph = { text: string; runs: DocRun[]; hasMath: boolean; hasImage: boolean };
  export type Letter = "A" | "B" | "C" | "D";
  export type DocFlag = "no_answer" | "answer_conflict" | "missing_options" | "unsupported_type" | "layout_fixed" | "has_math" | "has_image" | "has_dollar" | "duplicate_bank" | "duplicate_file";
  export type ParsedDocQuestion = { number: number; content: string; options: Record<Letter, string> | null; answer: Letter | null; flags: DocFlag[] };
  export type FlagLevel = "red" | "block" | "yellow" | "duplicate";
  export function flagLevel(f: DocFlag): FlagLevel;
  // docx-xml.ts
  export function parseDocumentXml(xml: string): DocParagraph[];
  // docx-reader.ts
  export async function readDocxParagraphs(bytes: Uint8Array): Promise<DocParagraph[]>; // ném lỗi nếu không có word/document.xml
  ```
  `color` "000000"/"auto" → null; `highlight` "none" → null; `shading` fill "FFFFFF"/"auto" → null. Ô bảng (`<w:tc>`) mỗi đoạn bên trong là một `DocParagraph` riêng. Giải mã `&amp; &lt; &gt; &quot; &apos;` và `&#...;`. `<w:tab/>` → dấu cách, `<w:br/>` → dấu cách. Bỏ đoạn rỗng sau khi trim.

- [ ] **Step 1: Test thất bại** (`describe("parseDocumentXml")`, XML dựng bằng helper `doc(...)` bọc `<w:document><w:body>…`):
  - "đọc chữ và gộp các run": hai run "Câu 1 " + "Nội dung" → `text === "Câu 1 Nội dung"`.
  - "đọc định dạng": run có `<w:b/>`, `<w:u w:val="single"/>`, `<w:color w:val="FF0000"/>`, `<w:highlight w:val="yellow"/>`, `<w:shd w:fill="FFFF00"/>` → marks tương ứng; `<w:u w:val="none"/>`, color `000000` → false/null.
  - "giải mã ký tự": `A &amp; B &lt; 3` → `"A & B < 3"`.
  - "ô bảng thành đoạn riêng": bảng 2 ô "1" và "B" → hai đoạn.
  - "đánh dấu công thức và hình": đoạn có `<m:oMath>` → `hasMath`; có `<w:drawing>` → `hasImage`.
  - "bỏ đoạn rỗng".
  - `flagLevel`: đủ 10 cờ theo Global Constraints.
- [ ] **Step 2:** `npx vitest run src/lib/doc-import/docx-xml.test.ts` → FAIL (chưa có module).
- [ ] **Step 3:** Implement (biểu thức chính quy như bản đọc thử đã dùng; không dùng `eval`). `readDocxParagraphs`: `JSZip.loadAsync(bytes)` → `word/document.xml` → `parseDocumentXml`.
- [ ] **Step 4:** Test PASS; lint, typecheck, `npm test` sạch.
- [ ] **Step 5:** Commit `feat: doc file Word thanh cac doan co dinh dang`.

### Task 2: Nhận diện câu và đáp án

**Files:**
- Create: `src/lib/doc-import/recognize.ts`, `src/lib/doc-import/answer-key.ts`
- Test: `src/lib/doc-import/recognize.test.ts`, `src/lib/doc-import/answer-key.test.ts`

**Interfaces:**
- Consumes: Task 1 types.
- Produces:
  ```ts
  // answer-key.ts
  export function parseInlineAnswer(text: string): Letter | null;            // "Đáp án: B", "ĐA: b", "Đáp án B"
  export function isAnswerKeyStart(text: string): boolean;                   // "ĐÁP ÁN", "Bảng đáp án", hoặc dòng có ≥3 cặp số–chữ
  export function parseAnswerKey(paras: readonly DocParagraph[]): Map<number, Letter>; // "1.B 2.C", "1-B", "1B", bảng: ô số rồi ô chữ
  // recognize.ts
  export type RecognizeResult = { questions: ParsedDocQuestion[]; warnings: string[] };
  export function recognizeQuestions(paras: readonly DocParagraph[]): RecognizeResult;
  ```
  Quy tắc (spec §4.3):
  - Câu: `/^câu\s*(\d+)\s*[:.)]?\s*(.*)$/i` (sau trim). Đoạn trước câu 1 và tiêu đề "PHẦN …" bị bỏ.
  - Phương án: chỉ nhận **chữ cái kế tiếp mong đợi** (A, rồi B, C, D) ở đầu dòng theo `/^([A-D])(?:[a-f](?=\.))?(?:[.):]\s*|\s+)(.*)$/`; có chữ thừa `[a-f]` → cờ `layout_fixed`. Dòng khác → nối (cách nhau một dấu cách) vào mục đang đọc.
  - Hết câu mà thiếu đúng chữ cái cuối X và có một dòng (không phải dòng phương án) kết thúc bằng ` X` → tách dòng đó thành phương án X (bỏ chữ cái cuối), cờ `layout_fixed`.
  - Có A–D đủ → `options`; có một phần → `missing_options`; không có A nhưng có dòng `/^[a-d][.)]/` hoặc không có phương án nào → `unsupported_type`, `options: null`.
  - Đáp án: `parseInlineAnswer` trên các dòng của câu (dòng này không nối vào nội dung); bảng đáp án (`isAnswerKeyStart` → hết phần câu hỏi, phần còn lại vào `parseAnswerKey`); định dạng: với lần lượt highlight, shading, underline, color, bold — mỗi loại, nếu đúng **một** phương án có ít nhất một run có loại đó (tính cả dòng nối tiếp) thì chọn phương án đó; các loại chỉ ra phương án khác nhau → conflict. Gộp ba nguồn: tất cả nguồn có kết quả trùng nhau → `answer`; khác nhau → `answer_conflict`, `answer: null`; không có → `no_answer`.
  - `has_math`/`has_image` nếu đoạn nào của câu có cờ; `has_dollar` nếu nội dung hoặc phương án chứa `$`.
  - `warnings`: số câu không liên tiếp/trùng số; > `MAX_IMPORT_ROWS` câu.
  - Nội dung/phương án: gộp khoảng trắng, trim.

- [ ] **Step 1: Test thất bại** (đoạn dựng bằng helper `p(text, marks?)`):
  - "câu chuẩn với đáp án tô vàng" → `{ number: 1, options: {A..D}, answer: "D", flags: [] }`.
  - "nối dòng bị ngắt ở câu hỏi và phương án" (dữ liệu như câu 3, 8 của file mẫu) → nội dung/phương án đầy đủ, **không** có `layout_fixed`.
  - "bỏ chữ cái thừa Aa., Cb." (như câu 141, 56) → options đúng, `layout_fixed`.
  - "chữ cái phương án ở cuối dòng" (câu 6: `"Xanh Ximông, S. Phuriê, R. Oen D"` tô vàng) → D = `"Xanh Ximông, S. Phuriê, R. Oen"`, answer D, `layout_fixed`.
  - "không tách nhầm khi phương án cuối đã có": C = "Cả A, B" + dòng "và D" rồi "D Khác" → C = "Cả A, B và D", D = "Khác".
  - "dòng nối tiếp bắt đầu bằng chữ cái + dấu chấm không phải phương án" (Review Focus 5): B = "A. Smith," + dòng "D. Ricardo" → B = "A. Smith, D. Ricardo", C/D đọc tiếp đúng.
  - "phần đầu trước Câu 1 bị bỏ" (Review Focus 2): "TRƯỜNG THPT…", "PHẦN I." → câu 1 không chứa chữ đó.
  - "dòng Đáp án: B trong câu" → answer B, dòng không vào nội dung.
  - "bảng đáp án cuối đề" (Review Focus 3): 2 câu không định dạng + "ĐÁP ÁN" + "1.C 2.A" → C, A; phương án D của câu 2 không chứa "ĐÁP ÁN".
  - "bảng đáp án dạng bảng Word": các đoạn "1","B","2","D" sau "Bảng đáp án" → B, D.
  - "mâu thuẫn": tô vàng A nhưng "Đáp án: C" → `answer_conflict`, answer null.
  - "không có đáp án" → `no_answer`.
  - "in đậm cả 4 phương án thì không tính, gạch chân 1 phương án thì tính" → answer theo gạch chân.
  - "thiếu phương án D" → `missing_options`; "câu Đúng/Sai a) b) c) d)" → `unsupported_type`, options null.
  - "ký tự $" → `has_dollar`; "đoạn có công thức" → `has_math`.
  - "số câu nhảy cóc" → `warnings.length === 1`.
  - `answer-key.test.ts`: các dạng `1.B 2.C`, `1-B`, `1B`, `1. b`, chữ thường, dòng thường không phải bảng ("Câu 1 có 3 ý") → `isAnswerKeyStart` false.
- [ ] **Step 2:** `npx vitest run src/lib/doc-import` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** PASS; lint, typecheck, `npm test` sạch.
- [ ] **Step 5:** Commit `feat: nhan dien cau hoi va dap an trong de tu go`.

### Task 3: Nghiệm thu bằng file mẫu thật 150 câu

**Files:**
- Create: `src/lib/doc-import/__fixtures__/150cauhoiTN.docx` (sao chép từ `C:\Users\TranTrungDung\Downloads\150cauhoiTN.docx`), `src/lib/doc-import/sample-150.test.ts`

**Interfaces:**
- Consumes: `readDocxParagraphs`, `recognizeQuestions`.

- [ ] **Step 1: Lấy đáp án độc lập**: script dùng một lần đặt ở scratchpad (KHÔNG import `src/lib/doc-import`) đọc `word/document.xml`, với mỗi "Câu N" lấy chữ cái đầu dòng (hoặc chữ cái cuối dòng) của đoạn có `w:highlight` → chuỗi 150 chữ cái. Mở file bằng Word/xem `dump` để đối chiếu tay ít nhất 10 câu ngẫu nhiên, gồm câu 6, 16, 56, 76, 141, 142, 144, 145, 146, 150.
- [ ] **Step 2: Test** `describe("file mẫu 150cauhoiTN.docx")`:
  - "đọc đủ 150 câu, số 1..150, không cảnh báo chung".
  - "đáp án khớp 150 đáp án tô vàng": `expect(questions.map(q => q.answer).join("")).toBe(EXPECTED)` với `EXPECTED` là chuỗi ở Step 1 viết thẳng vào test.
  - "không câu nào có cờ đỏ hoặc chặn" (`flagLevel` ∉ red/block).
  - "câu 6: D = 'Xanh Ximông, S. Phuriê, R. Oen'"; "câu 56: C = 'Gia đình'"; "câu 141: B bắt đầu 'Nâng cao năng suất'".
  - "câu 3: phương án D nối đủ '… của C. Mác và Ph. Ăngghen'".
- [ ] **Step 3:** Chạy; nếu FAIL do bộ nhận diện thì sửa Task 2 (thêm test đơn vị tái hiện trường hợp trước khi sửa).
- [ ] **Step 4:** Commit `test: nghiem thu nhap Word bang file mau 150 cau`.

### Task 4: Dịch vụ máy chủ: nhận diện loại file, xem trước, xác nhận

**Files:**
- Create: `src/lib/doc-import/detect.ts`, `src/lib/doc-import/to-rows.ts` (thuần), `src/lib/doc-import/import-service.ts` (`server-only`)
- Test: `src/lib/doc-import/detect.test.ts`, `src/lib/doc-import/to-rows.test.ts`; `scripts/integration.ts` (mục "== 13. Nhập câu hỏi từ Word")

**Interfaces:**
- Consumes: Task 1–2; `isSafeZip`, `parseImportRows`, `duplicateKey`, `TEMPLATE_HEADER`, `MAX_IMPORT_ROWS` (`question-import.ts`), `distributeEvenly` (`exam-scoring.ts`), `ExamSchema`.
- Produces:
  ```ts
  // detect.ts
  export type FileKind = "xlsx" | "docx" | "pdf";
  export async function detectFileKind(bytes: Uint8Array): Promise<FileKind | null>; // %PDF- → pdf; zip an toàn có word/document.xml → docx; có xl/workbook.xml → xlsx
  // to-rows.ts
  export type ConfirmItem = { number: number; content: string; options: Record<Letter, string>; answer: Letter };
  export function escapeDollar(text: string): string;                 // "$" → "\\$", "\\$" giữ nguyên
  export function itemsToRows(items: readonly ConfirmItem[]): string[][]; // [TEMPLATE_HEADER, ...]; Dạng "CHON1", Mức độ "Thông hiểu", Chuyên đề "", Giải thích ""
  // import-service.ts
  export type DocPreview = { fileName: string; questions: ParsedDocQuestion[]; warnings: string[] };
  export async function buildDocPreview(ownerId: string, subjectId: string, fileName: string, paras: DocParagraph[]): Promise<DocPreview>; // thêm duplicate_bank / duplicate_file
  export type ConfirmInput = { subjectId: string; fileName: string; createExam: boolean; examTitle: string; items: ConfirmItem[] };
  export type ConfirmResult =
    | { ok: true; created: number; reused: number; examId: string | null; examTitle: string | null }
    | { ok: false; message: string; errors?: { number: number; messages: string[] }[] };
  export async function confirmDocImport(ownerId: string, input: ConfirmInput): Promise<ConfirmResult>;
  ```
  `confirmDocImport`: Zod (items 1..500, chuỗi ≤ 5000/1000 ký tự, chữ cái A–D, `examTitle` theo `ExamSchema.title` khi `createExam`) → môn tồn tại → `parseImportRows(itemsToRows(items))` (lỗi dòng `r` → `items[r - 2].number`) → map `duplicateKey` → id câu đã có (cùng chủ, môn, chưa xóa) → `db.$transaction(async tx => …)`: tạo câu mới, nếu `createExam` tạo `Exam` + `ExamQuestion` theo thứ tự `items`, điểm `distributeEvenly(n, 10)`.

- [ ] **Step 1: Test thất bại**:
  - `detect.test.ts` (Review Focus 1): bytes `%PDF-1.4…` → "pdf"; zip (dựng bằng `jszip`) có `word/document.xml` → "docx"; có `xl/workbook.xml` → "xlsx"; ảnh PNG / chữ ngẫu nhiên / zip rỗng → null.
  - `to-rows.test.ts`: `escapeDollar("Giá $5 và \\$3")` → `"Giá \\$5 và \\$3"`; `itemsToRows` cho 2 câu → qua `parseImportRows` ok, `valid.length === 2`, đáp án đúng chữ.
  - Integration mục 13 (dữ liệu `@itest.local`, đọc `__fixtures__/150cauhoiTN.docx` bằng `readDocxParagraphs` + `recognizeQuestions`):
    - `buildDocPreview` cho `t1` → 150 câu, không câu nào `duplicate_bank`.
    - `confirmDocImport` 150 câu + tạo đề → `created 150`, đề có 150 `ExamQuestion`, tổng điểm 10.
    - Gọi lại `confirmDocImport` cùng dữ liệu, `createExam: false` (Review Focus 4) → `created 0, reused 150`, số câu của `t1` vẫn 150.
    - `buildDocPreview` lần nữa → mọi câu có `duplicate_bank`.
    - Đoạn đề tự dựng có hai câu giống hệt nhau (khác số) → câu thứ hai có `duplicate_file`, câu đầu không.
    - `t2` (giáo viên khác) xác nhận cùng dữ liệu → `created 150` (không dùng câu của `t1`).
    - Một item sai (đáp án "E" hoặc phương án rỗng) → `ok: false`, không tạo câu nào (đếm trước/sau bằng nhau).
- [ ] **Step 2:** `npx vitest run src/lib/doc-import` và `npm run test:integration` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** PASS; lint, typecheck, `npm test`, `npm run test:integration` sạch.
- [ ] **Step 5:** Commit `feat: dich vu xem truoc va xac nhan nhap cau hoi tu Word`.

### Task 5: Action, giao diện xem trước, cấu hình kích thước

**Files:**
- Modify: `src/app/actions/question-import.ts` (thêm 2 action), `src/components/question-import-form.tsx`, `src/app/teacher/questions/import/page.tsx`, `next.config.ts`
- Create: `src/components/doc-import-preview.tsx` (`"use client"`)

**Interfaces:**
- Consumes: Task 4.
- Produces:
  ```ts
  export type QuestionFileState =
    | undefined
    | { kind: "excel"; result: ImportState }
    | { kind: "preview"; subjectId: string; preview: DocPreview }
    | { kind: "error"; message: string; needLogin?: boolean };
  export async function readQuestionFileAction(_s: QuestionFileState, fd: FormData): Promise<QuestionFileState>;
  export async function confirmDocImportAction(input: ConfirmInput): Promise<ConfirmResult & { needLogin?: boolean }>;
  ```
  `readQuestionFileAction`: kiểm phiên bằng `getCurrentUser` (giáo viên), không `redirect`; đọc bytes; `detectFileKind`; `xlsx` → giữ đúng logic `importQuestions` cũ (tách phần thân hiện tại thành hàm dùng chung, giới hạn 1 MB như cũ); `docx` (≤ 4 MB) → `readDocxParagraphs` → `recognizeQuestions` → `buildDocPreview`; `pdf` → Task 6 (tạm trả "chưa hỗ trợ PDF" cho đến Task 6); `null` → "File không phải Excel (.xlsx), Word (.docx) hoặc PDF hợp lệ.". Lỗi đọc → thông báo tiếng Việt, không lộ chi tiết.
  `next.config.ts`: `experimental: { serverActions: { bodySizeLimit: "5mb" } }` (theo `node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/serverActions.md`).

- [ ] **Step 1:** Form: `accept=".xlsx,.docx,.pdf,…"`, nhãn "File Excel, Word hoặc PDF (Excel tối đa 1 MB, Word/PDF tối đa 4 MB)"; dùng `readQuestionFileAction`; trạng thái `excel` hiển thị như hiện nay; `preview` → `<DocImportPreview subjectId preview />`.
- [ ] **Step 2:** `DocImportPreview` theo bản phác spec §4.4: dòng tóm tắt "Đã đọc N câu từ "<file>" · X sẵn sàng · Y cần xem lại", cảnh báo chung; mỗi câu một thẻ (nội dung qua `MathText`, 4 phương án, đáp án đúng tô xanh), ô tích (mặc định tích, trừ `duplicate_*`; khóa với cờ chặn), ô chọn đáp án A–D; cờ đỏ viền đỏ, cờ vàng chữ vàng, mỗi cờ có câu giải thích tiếng Việt; ô "Tạo luôn đề thi" + tên đề (mặc định tên file bỏ đuôi); nút "Nhập N câu" khóa khi còn câu được tích mà đỏ chưa chọn đáp án hoặc khi đang gửi; kết quả: "Đã nhập X câu mới, dùng lại Y câu đã có" (+ link đề `/teacher/exams/<id>`), lỗi theo số câu, `needLogin` → link đăng nhập lại; nút "Chọn file khác".
- [ ] **Step 3:** Trang: tiêu đề "Nhập câu hỏi từ file", hướng dẫn thêm mục Word/PDF (đề tự gõ "Câu 1 … A … B …", đáp án tô màu/gạch chân/in đậm, dòng "Đáp án: B" hoặc bảng đáp án cuối đề; chỉ câu chọn 1 đáp án; công thức Word và hình chưa đọc được), `metadata.title` "Nhập câu hỏi từ file | Luyện thi THPT".
- [ ] **Step 4: Thử tay** (`npm run dev`, `gv.hoa@demo.local`): nhập `150cauhoiTN.docx` (chọn môn GDKT&PL) → xem trước 150 câu, 0 đỏ; câu 6 có cờ vàng; bỏ tích 2 câu, chọn tạo đề → "Đã nhập 148 câu mới…", đề 148 câu tổng 10 điểm; nhập lại cùng file → câu bị đánh dấu "đã có trong ngân hàng"; Excel mẫu vẫn nhập như cũ; file ảnh đổi đuôi `.docx` → thông báo lỗi; 375px không tràn. Xóa dữ liệu thử của `gv.hoa` sau đó bằng `npm run db:demo` (nếu bị chốt chặn học sinh thật, KHÔNG dùng `--force`: báo người dùng).
- [ ] **Step 5:** lint, typecheck, `npm test`, `npm run build` sạch. Commit `feat: giao dien xem truoc khi nhap cau hoi tu Word`.

### Task 6: PDF

**Files:**
- Modify: `package.json` (thêm `unpdf` — kiểm tra trên npm còn được bảo trì và chạy trên Node/Vercel trước khi cài; nếu không phù hợp dùng `pdfjs-dist` bản legacy), `src/app/actions/question-import.ts`
- Create: `src/lib/doc-import/pdf-reader.ts`, `src/lib/doc-import/__fixtures__/de-mau.pdf`
- Test: `src/lib/doc-import/pdf-reader.test.ts`

**Interfaces:**
- Produces: `export async function readPdfParagraphs(bytes: Uint8Array, opts?: { maxPages?: number }): Promise<DocParagraph[]>` — mỗi dòng (gộp các mảnh chữ cùng toạ độ y, làm tròn, sắp theo x) là một đoạn, `runs` một run không định dạng; `isEvalSupported: false`; > `maxPages` (mặc định 60) → ném lỗi có `code: "TOO_MANY_PAGES"`; không có chữ → mảng rỗng.

- [ ] **Step 1: Fixture**: script dùng một lần ở scratchpad dùng `pdf-lib` + `@pdf-lib/fontkit` cài **tạm ngoài dự án** và font `C:\Windows\Fonts\arial.ttf`, tạo `de-mau.pdf` 1 trang: tiêu đề trường, 3 câu (một câu phương án dài xuống dòng), câu 2 có "Đáp án: C", cuối có "ĐÁP ÁN" + "1.B 2.C 3.D". Commit file PDF.
- [ ] **Step 2: Test thất bại**: "đọc dòng có dấu tiếng Việt" (`"Câu 1"` có trong text đoạn); "nhận diện 3 câu và đáp án B, C, D qua `recognizeQuestions`"; "bytes không phải PDF → ném lỗi".
- [ ] **Step 3:** `npx vitest run src/lib/doc-import/pdf-reader.test.ts` → FAIL; implement; PASS.
- [ ] **Step 4:** Nối vào `readQuestionFileAction`: `pdf` → `readPdfParagraphs` → nếu rỗng: "File PDF không có chữ (có thể là ảnh scan), không đọc được."; quá trang: "File PDF quá 60 trang, hãy tách nhỏ."; rồi như Word. Thử tay nhập `de-mau.pdf`.
- [ ] **Step 5:** lint, typecheck, `npm test`, `npm run build` sạch. Commit `feat: nhap cau hoi tu file PDF`.

### Task 7: Tài liệu

**Files:**
- Modify: `CLAUDE.md` (mục "Nhập câu hỏi"), `docs/04-trang-thai-va-kich-ban-demo.md` (F13: thêm Word/PDF; kịch bản demo giáo viên: nhập `150cauhoiTN.docx`; câu hỏi hội đồng "đọc đề tự gõ thế nào, sai thì sao?"; số test), `docs/05-chuan-bi-bao-ve.md` (số test), `docs/superpowers/specs/2026-12-11-nhap-word-pdf-design.md` (mục 4.3: nối dòng bị ngắt **không** gắn cờ vàng, vì 83/150 câu của file mẫu bị ngắt dòng — cờ sẽ thành nhiễu).

- [ ] **Step 1:** Cập nhật như trên; `CLAUDE.md` ghi: `src/lib/doc-import/` (docx-xml, docx-reader, pdf-reader, recognize, answer-key, detect, to-rows, import-service), quy tắc "không đoán đáp án", bước xác nhận chạy lại `parseImportRows`, câu trùng dùng lại, giới hạn 4 MB / 60 trang, `bodySizeLimit 5mb`.
- [ ] **Step 2:** lint, typecheck, `npm test`, `npm run test:integration`, `npm run build` sạch. Commit `docs: nhap cau hoi tu Word va PDF`.
