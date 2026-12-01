# Thiết kế: Kho đề luyện tập có sẵn cho học sinh

Ngày: 2026-12-01 · Nhánh: `feat/kho-de-luyen-tap`

## 1. Mục đích

Khi bảo vệ đồ án, học sinh đăng nhập vào là thấy ngay một **kho đề luyện tập** có sẵn, chia theo
**môn → chủ đề**, không cần vào lớp hay nhập mã. Mục đích chính: hệ thống có dữ liệu thật, đầy đủ mọi
môn để trình bày. Câu hỏi do Claude tự soạn.

## 2. Mục tiêu / không làm / tránh

**Mục tiêu**
- 9 môn (đúng danh sách trong `prisma/seed.ts`) × 2 chủ đề × 1 đề = **18 đề, mỗi đề 40 câu** (~720 câu).
- Mọi câu là dạng **chọn 1 đáp án, đúng 4 phương án A–D, đúng 1 phương án đúng**, có lời giải ngắn và mức độ.
- Học sinh nào cũng làm được, làm nhiều lần, nộp xong xem được đáp án và lời giải.
- Nạp bằng một lệnh, xóa được, chạy lại không tạo trùng.

**Không làm**
- Không làm giao diện để giáo viên tự đánh dấu đề "công khai" (chỉ nạp bằng script).
- Không làm chế độ "làm từng câu, xem đáp án ngay" (mục mở rộng trong `01-dac-ta-chuc-nang.md`).
- Không thêm dạng Đúng/Sai hay trả lời ngắn vào kho đề.

**Tránh (làm thì coi như hỏng dù chạy được)**
- Đáp án sai hoặc câu hỏi mơ hồ: hội đồng có thể đọc thử.
- Lộ `isCorrect`/`correctText` khi bài đang làm, hoặc đáp án hiện ra cho bài giao **thường** sớm hơn quy tắc cũ.
- Script xóa dữ liệu ngoài `@demo.local`.

## 3. Ràng buộc từ hệ thống hiện có

- Học sinh chỉ làm bài qua `Assignment`. Bài giao không gắn lớp (`classId = null`) đã được `decideStart`
  cho qua mà không cần là thành viên lớp.
- `answersVisibility("AFTER_SUBMIT", …)` chỉ hiện đáp án khi **hết lượt** hoặc bài đóng. Đề luyện tập cho
  làm nhiều lượt nên phải có ngoại lệ.
- `MAX_ATTEMPTS = 20`, `MAX_DURATION_MIN = 300` (`assignment-schemas.ts`).
- `npm run db:demo` xóa toàn bộ dữ liệu `@demo.local` lúc bắt đầu.
- Đề đã giao thì khóa sửa: phù hợp, kho đề không cần sửa trên giao diện.

## 4. Các cách đã cân nhắc

| Cách | Mô tả | Đánh đổi |
|---|---|---|
| **1. Kho đề công khai trên `Assignment` (ĐÃ CHỌN)** | Thêm `Exam.topic`, `Assignment.isPublic`; trang `/student/practice` | Sửa CSDL + 1 trang mới; dùng lại toàn bộ chấm điểm, xem lại, lịch sử đã có test |
| 2. Nạp đề vào lớp demo `MATH22` | Không sửa code | Chỉ học sinh trong lớp thấy, không chia môn/chủ đề, lớp Toán có đề Sử trông lạ |
| 3. Chế độ luyện tập riêng (bảng lượt làm riêng) | Không qua `Assignment` | Viết lại chấm điểm, khóa dòng, xem lại: nhiều việc, dễ lỗi |

Người dùng chọn **cách 1**.

## 5. Thiết kế

### 5.1. CSDL (một migration)
- `Exam.topic String?`: chủ đề của đề (đề thường để trống).
- `Assignment.isPublic Boolean @default(false)` + `@@index([isPublic, isActive])`.
- Quy ước: `isPublic = true` thì luôn `classId = null`. Script bảo đảm điều này. Truy vấn kho đề lọc thêm
  `classId: null` để chắc chắn.

### 5.2. Quy tắc xem đáp án (`answer-visibility.ts`)
- Thêm tham số `isPublic` (mặc định `false`). Với `AFTER_SUBMIT` + `isPublic = true` → `available` ngay
  sau mỗi lần nộp. Lý do: luyện tập không tính điểm thật, học sinh cần xem lời giải để học.
- Bài giao thường **giữ nguyên** hành vi cũ. Test cũ phải pass, thêm test cho nhánh mới.
- `results.ts` truyền `assignment.isPublic` vào.

### 5.3. Truy vấn (`src/lib/practice.ts`)
- `listPracticeSubjects()`: các môn có đề công khai, kèm số đề.
- `listPracticeExams(studentId, subjectId?)`: đề công khai đang hoạt động, nhóm theo `topic`, kèm số câu,
  thời gian, số lần học sinh đã làm và **điểm cao nhất** (dùng lại cách tính điểm đại diện trong `stats.ts`).
- Chỉ trả trường hiển thị, không bao giờ chọn `Option.isCorrect`.

### 5.4. Giao diện
- Trang `/student/practice` (có `id="main"`): hàng nút chọn môn (`?mon=<subjectId>`, mặc định môn đầu),
  dưới là các nhóm chủ đề, mỗi đề một thẻ:

```
Kho đề luyện tập
[Toán] [Vật lí] [Hóa học] [Sinh học] ...

Ứng dụng đạo hàm và khảo sát hàm số
┌───────────────────────────────────────────┐
│ Đề luyện tập số 1                          │
│ 40 câu · 90 phút · Đã làm 2 lần · Cao nhất 8,25 │
│                         [Làm bài]          │
└───────────────────────────────────────────┘
```
- Nút "Làm bài" dùng lại `startAttemptAction` có sẵn (đang làm dở thì làm tiếp).
- Thêm mục "Kho đề luyện tập" vào `nav-links.tsx` của học sinh và một ô dẫn vào trên `/student`.
- Kiểm tra giao diện ở 375px như các trang khác.

### 5.5. Dữ liệu và script
- Nội dung: `prisma/practice-data/<mon>.ts`, mỗi file xuất `{ subject, topics: [{ topic, title, durationMin,
  questions: [{ content, options: [4 chuỗi], correct: 0..3, explanation, level }] }] }`.
- Script `prisma/practice.ts`:
  - Tài khoản chủ sở hữu `kho.de@demo.local` (vai trò giáo viên, mật khẩu demo).
  - Xóa dữ liệu cũ của **riêng tài khoản này** rồi tạo lại: câu hỏi → đề (có `topic`, điểm chia đều 10/40
    = 0,25 mỗi câu) → bài giao `isPublic = true`, `classId = null`, `maxAttempts = 20`,
    `showAnswers = AFTER_SUBMIT`, `shuffleOptions = true`, không giờ mở/đóng, mã bài sinh như bình thường.
  - Từ chối chạy khi `NODE_ENV=production`.
  - Lệnh: `npm run db:practice` và `npm run db:practice:clear`.
- `prisma/demo.ts` gọi hàm nạp kho đề ở cuối, vì `db:demo` xóa hết `@demo.local` lúc bắt đầu.
- Thời gian: Toán 90 phút, các môn khác 50 phút.

### 5.6. Danh sách chủ đề (chương trình lớp 12, GDPT 2018)

| Môn | Chủ đề 1 | Chủ đề 2 |
|---|---|---|
| Toán | Ứng dụng đạo hàm và khảo sát hàm số | Nguyên hàm và tích phân |
| Vật lí | Vật lí nhiệt và khí lí tưởng | Từ trường và cảm ứng điện từ |
| Hóa học | Ester – Lipid và Carbohydrate | Đại cương về kim loại |
| Sinh học | Cơ sở phân tử của di truyền | Quy luật di truyền |
| Tiếng Anh | Ngữ pháp (thì, câu bị động, mệnh đề quan hệ) | Từ vựng, phát âm và đọc hiểu ngắn |
| Lịch sử | Trật tự thế giới sau Chiến tranh lạnh và ASEAN | Cách mạng tháng Tám và kháng chiến chống Pháp (1945–1954) |
| Địa lí | Địa lí tự nhiên Việt Nam | Dân cư và các ngành kinh tế Việt Nam |
| GDKT&PL | Tăng trưởng, phát triển kinh tế và hội nhập | Quyền và nghĩa vụ của công dân |
| Tin học | Mạng máy tính và Internet | Tạo trang web với HTML và CSS |

Tỉ lệ mức độ mỗi đề (gợi ý): ~40% nhận biết, ~30% thông hiểu, ~20% vận dụng, ~10% vận dụng cao.
Toán dùng công thức `$...$` (KaTeX, dựng sẵn ở máy chủ như hiện tại).

### 5.7. Kiểm thử
- `answer-visibility.test.ts`: nhánh `isPublic`, và bảo đảm bài thường không đổi.
- `practice-data.test.ts`: mỗi môn đủ 2 chủ đề; mỗi đề ≥ 40 câu; mỗi câu đúng 4 phương án khác nhau,
  `correct` trong 0..3; không trùng nội dung trong đề; mỗi câu qua được `parseQuestionForm` (cùng luật với
  giao diện soạn câu); công thức Toán dựng KaTeX không lỗi.
- Chạy `lint`, `typecheck`, `test`; chạy `db:practice` rồi đăng nhập `hs01@demo.local` làm thử một đề,
  xem kết quả và lời giải.

## 6. Bảo đảm chất lượng nội dung
- Soạn theo từng môn, mỗi môn một commit để dễ xem lại.
- Sau khi soạn xong mỗi môn, rà lại từng câu: đáp án đúng duy nhất, phương án nhiễu hợp lí, lời giải khớp đáp án.
- Câu tính toán (Toán, Lí, Hóa) phải tự tính lại khi rà.

## 7. Để lại cho người làm
- Tên chính xác hàm/biến, cách nhóm thẻ trên giao diện, màu sắc theo các trang hiện có.
- Cách sinh mã bài giao (dùng lại hàm hiện có).
