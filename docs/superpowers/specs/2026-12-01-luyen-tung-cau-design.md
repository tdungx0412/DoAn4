# Thiết kế: Luyện từng câu, xem đáp án ngay

Ngày: 2026-12-01 · Nhánh: `feat/luyen-tung-cau` (tách từ `feat/bang-xep-hang`)
Mục 6.1 trong `docs/01-dac-ta-chuc-nang.md` (phần mở rộng).

## 1. Mục đích

Sau khi làm thử một đề trong kho luyện tập, học sinh **ôn kỹ từng câu**: mỗi lần một câu, chọn đáp án là biết ngay
đúng/sai kèm lời giải, rồi sang câu tiếp. Tiến độ được **lưu lại**, hôm sau vào vẫn làm tiếp và thẻ đề hiện
"Đã luyện 25/40 · đúng 80%".

## 2. Mục tiêu / không làm / tránh

**Mục tiêu**
- Chế độ "Luyện từng câu" cho 18 đề trong kho luyện tập (`Assignment.isPublic`).
- Chỉ **mở sau khi học sinh đã nộp ít nhất 1 lần "Làm bài"** đề đó (giữ công bằng cho bảng xếp hạng tính lần làm đầu).
- Trả lời một lần là **chốt** cho câu đó; "Luyện lại từ đầu" xóa tiến độ của chính học sinh trong đề.
- Lưu tiến độ trong CSDL; thẻ đề hiện số câu đã luyện và tỉ lệ đúng; vào lại thì tới câu chưa làm đầu tiên.

**Không làm**
- Luyện từng câu cho bài do giáo viên giao; giáo viên xem tiến độ luyện của học sinh; luyện theo chủ đề trộn nhiều đề; đồng hồ.

**Tránh (làm thì coi như hỏng)**
- Đáp án/lời giải của câu **chưa trả lời** xuống trình duyệt (kể cả câu kế tiếp).
- Luyện từng câu làm thay đổi lượt làm, số lần làm còn lại, điểm, bảng điểm, bảng xếp hạng.
- Học sinh luyện được trước khi nộp bài lần đầu, hoặc gửi câu không thuộc đề đó.
- Học sinh này thấy hoặc xóa tiến độ của học sinh khác.

## 3. Phương án đã cân nhắc

| | Mô tả | Đánh đổi |
|---|---|---|
| Lưu tiến độ? | A. không lưu (bộ nhớ trình duyệt) / **B. lưu CSDL (chọn)** | B tốn một bảng nhưng làm tiếp được và có số liệu trên thẻ đề |
| Cách lưu | **1. Bảng `PracticeAnswer` mỗi câu một dòng (chọn)** / 2. dùng lại `Attempt`/`Answer` + cờ / 3. một khối JSON mỗi đề | 1 tách khỏi phần làm bài, ràng buộc duy nhất chống hai tab; 2 phải lọc cờ ở rất nhiều chỗ; 3 khó thống kê, dễ ghi đè |
| Chống gian lận bảng xếp hạng | **A. mở sau khi nộp 1 lần (chọn)** / B. luyện tự do, ai luyện trước thì không lên bảng / C. chấp nhận | A công bằng, dễ hiểu, hợp trình tự làm thử → ôn |
| Đổi đáp án | **Trả lời một lần là chốt (chọn)** + "Luyện lại từ đầu" | Giống Quizizz; tỉ lệ đúng có ý nghĩa |

## 4. Thiết kế

### 4.1 CSDL
```prisma
model PracticeAnswer {
  id           String   @id @default(cuid())
  studentId    String
  assignmentId String
  questionId   String
  selected     Json?     // giống Answer.selected
  textAnswer   String?
  isCorrect    Boolean
  answeredAt   DateTime @default(now())
  // onDelete: Cascade cả ba quan hệ: xóa học sinh/bài giao/câu hỏi (script demo, kho đề) thì xóa theo.
  @@unique([studentId, assignmentId, questionId])
  @@index([assignmentId, studentId])
}
```
Migration dùng đúng hoa thường tên bảng (đã có test chặn).

### 4.2 Quy tắc (hàm thuần, có test) — `src/lib/learn-rules.ts`
- `learnAccess({ isPublic, isActive, classId, submittedCount })` → `"ok" | "not_practice" | "closed" | "need_attempt"`:
  không công khai hoặc có lớp → `not_practice`; `isActive` false → `closed`; chưa có lượt SUBMITTED → `need_attempt`.
- `summarizeLearn(total, answers: { isCorrect }[])` → `{ answered, correct, total, correctRate (0..1 | null), done }`.
- `firstUnanswered(questionIds theo vị trí, answeredIds)` → chỉ số câu bắt đầu (hết thì 0, kèm cờ `done`).
- `learnFeedback(question, parsedAnswer)` → `{ isCorrect, correctOptionIds, correctText }` dùng lại `gradeQuestion`.

### 4.3 Máy chủ — `src/lib/learn.ts` (`server-only`) và `src/app/actions/learn.ts`
- `getLearnSession(studentId, assignmentId)`: kiểm `learnAccess`; trả câu hỏi theo `position` qua **`buildQuestionViews`** (danh sách trắng, không xáo đáp án), cộng **kết quả của các câu ĐÃ trả lời** (đáp án của mình, đúng/sai, đáp án đúng, lời giải dựng sẵn bằng `renderMathToHtml`). Câu chưa trả lời: không có trường đáp án/lời giải.
- Action `answerPracticeQuestion(assignmentId, questionId, raw)` — **trả về kết quả, không `redirect`** (gọi từ mã trình duyệt):
  1. `requireRole("STUDENT")`; kiểm `learnAccess`; kiểm câu thuộc đề của bài giao (`examQuestion`); `parseAnswerInput` (Zod/validate hiện có), câu trả lời rỗng bị từ chối.
  2. Ghi `PracticeAnswer` bằng `create`; trùng khóa duy nhất (P2002, hai tab/bấm đúp) → đọc dòng đã có và trả **kết quả đã chốt**, không ghi đè.
  3. Trả `{ ok: true, isCorrect, yourAnswer, correctOptionIds, correctText, explanationHtml, progress }` hoặc `{ ok: false, message }`.
- Action `resetPracticeProgress(assignmentId)`: `deleteMany({ studentId: user.id, assignmentId })`, trả `{ ok }`.
- Kho đề (`practice.ts` / `practice-catalog.ts`): thẻ đề có thêm `learn: { answered, correct, total } | null` (null khi chưa mở) — một truy vấn `groupBy` theo `assignmentId` cho học sinh.

### 4.4 Giao diện
- Thẻ đề ở `/student/practice`:
  - Chưa nộp lần nào: dòng nhỏ "Làm bài một lần để mở chế độ luyện từng câu."
  - Đã nộp: nút phụ **"Luyện từng câu"** (hoặc "Luyện tiếp" nếu đang dở) + "Đã luyện 25/40 · đúng 80%".
- Trang `/student/practice/[assignmentId]/learn` (server lấy phiên, client component `PracticeLearner` điều khiển):
```
Toán – Nguyên hàm và tích phân            Câu 13/40 · Đã làm 12 · Đúng 10
[=========-----------------------------]
∫ x² dx bằng
( ) A. 2x + C     (•) B. x³/3 + C   ...
                                    → sau khi chọn:
✔ Chính xác!  (hoặc ✘ Chưa đúng. Đáp án đúng: B)
Lời giải: ...
[← Câu trước]                [Câu tiếp →]
                      [Luyện lại từ đầu]  (xác nhận)
```
  - Chọn đáp án là gửi ngay (chọn 1); Đúng/Sai và trả lời ngắn có nút "Kiểm tra" (để chung cho cả 3 dạng dù kho hiện chỉ có chọn 1).
  - Câu đã làm: hiện lại kết quả, không cho chọn lại. Hết câu: màn tổng kết "Đúng 34/40" + nút "Luyện lại từ đầu", "Về kho đề".
  - Không truy cập được (chưa nộp/không phải đề luyện tập): trang thông báo + link về kho đề (không 500).
  - Dùng `MathHtml` với HTML dựng sẵn, **không import KaTeX** ở trang học sinh (theo quy ước dự án).

### 4.5 Kiểm thử
- `learn-rules.test.ts`: `learnAccess` đủ 4 nhánh; `summarizeLearn` (0 câu, tỉ lệ, done); `firstUnanswered`; `learnFeedback` cho 3 dạng câu.
- Tích hợp `scripts/integration.ts` mục 12: chưa nộp → từ chối; nộp xong → làm được; trả lời trả về đúng/sai + đáp án **chỉ của câu đó**; dữ liệu phiên **không chứa đáp án câu chưa làm**; trả lời lần 2 cùng câu → giữ kết quả lần 1; câu không thuộc đề → từ chối; học sinh khác không thấy/xóa tiến độ của nhau; luyện xong số lượt làm và bảng xếp hạng không đổi; "Luyện lại" chỉ xóa của mình.
- Thử tay: học sinh hs01 luyện vài câu, tải lại trang vẫn giữ, sang câu tiếp, luyện lại từ đầu; 375px.

### 4.6 Dữ liệu demo
- `prisma/demo.ts`: hs01 đã luyện 10 câu đầu đề Toán "Ứng dụng đạo hàm…" (8 đúng) để thẻ đề có số liệu khi bảo vệ.

## 5. Để lại cho người làm
- Kiểu dáng chi tiết, màu đúng/sai theo các trang hiện có; điều hướng bằng nút (có thể thêm phím tắt).

## 6. Quyết định do Claude đưa ra (người dùng kiểm tra lại)
- Luyện từng câu **không xáo đáp án** (thứ tự A–D gốc) cho dễ đối chiếu lời giải.
- Bài giao bị giáo viên/kho tắt (`isActive` false) thì không luyện được; tiến độ cũ vẫn giữ.
- Chọn đáp án là gửi ngay với câu chọn 1 (đúng tinh thần "xem đáp án ngay"); hai dạng còn lại có nút "Kiểm tra".
- Không giới hạn số lần "Luyện lại từ đầu"; tiến độ luyện không vào bảng điểm của giáo viên.
