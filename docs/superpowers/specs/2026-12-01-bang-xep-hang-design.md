# Thiết kế: Bảng xếp hạng cho bài giao

Ngày: 2026-12-01 · Nhánh: `feat/bang-xep-hang` (tách từ `feat/kho-de-luyen-tap`)
Mục 6.2 trong `docs/01-dac-ta-chuc-nang.md` (phần mở rộng).

## 1. Mục đích

Học sinh nộp bài xong thấy mình đứng ở đâu so với các bạn, tạo động lực thi đua như Quizizz/Wayground,
nhưng **không phơi điểm thấp** của từng người. Giáo viên quyết định bài nào hiện bảng xếp hạng.

Giáo viên đã có bảng điểm sắp theo điểm (`buildGradebook`, sort `"score"`), nên giá trị mới nằm ở phía học sinh.

## 2. Mục tiêu / không làm / tránh

**Mục tiêu**
- Học sinh (đã nộp ít nhất một lượt) thấy **top 10** (hạng, tên, điểm) và **hạng của chính mình** ("Bạn hạng 14/32 · 6,5 điểm").
- Giáo viên bật/tắt bảng xếp hạng cho từng bài giao: khi tạo bài và bất cứ lúc nào sau đó.
- Giáo viên xem được bảng xếp hạng như học sinh thấy, ngay trên trang kết quả bài giao.
- Áp dụng cho bài giao cho lớp, bài mở bằng mã, và đề trong kho luyện tập.

**Không làm**
- Bảng xếp hạng thời gian thực (tự cập nhật không cần tải lại), bảng xếp hạng tổng theo lớp/môn, huy hiệu, điểm thưởng.

**Tránh (làm thì coi như hỏng)**
- Học sinh chưa nộp bài thấy điểm người khác.
- Lộ email hoặc bất kỳ trường nào ngoài tên và điểm của học sinh khác.
- Học sinh xem được bảng xếp hạng của bài giao cho lớp mà mình không thuộc (hoặc bài mình chưa làm).
- Bài đã tắt bảng xếp hạng vẫn trả dữ liệu xếp hạng về trình duyệt.

## 3. Phương án đã cân nhắc

| Phương án | Mô tả | Đánh đổi |
|---|---|---|
| A. Top 10 + hạng của mình (**chọn**) | Thấy 10 người đầu và vị trí của mình | Thi đua mà không phơi tên người điểm thấp |
| B. Toàn bộ danh sách | Mọi tên + điểm | Lộ điểm thấp, dễ bị hỏi về quyền riêng tư |
| C. Chỉ hạng của mình | Không thấy tên ai | Riêng tư nhất nhưng mất cảm giác bảng xếp hạng |

| Cách làm | Mô tả | Đánh đổi |
|---|---|---|
| 1. Giáo viên bật/tắt từng bài (**chọn**) | Cột `Assignment.showLeaderboard` | Thêm migration và nút; trả lời được câu hỏi quyền riêng tư |
| 2. Luôn bật | Không cấu hình | Nhanh nhưng áp đặt với bài kiểm tra thật |

## 4. Thiết kế

### 4.1 CSDL
- `Assignment.showLeaderboard Boolean @default(true)`. Migration dùng đúng hoa thường tên bảng (`Assignment`); test `migrations.test.ts` đã chặn lỗi này.
- `prisma/practice-seed.ts` để mặc định (true) cho 18 đề luyện tập.

### 4.2 Quy tắc xếp hạng (hàm thuần `src/lib/leaderboard.ts`, có test)
- Mỗi học sinh một dòng, chỉ tính học sinh có **ít nhất một lượt SUBMITTED có điểm**.
- Lượt đại diện = lượt có **điểm cao nhất**; nếu nhiều lượt cùng điểm cao nhất, lấy lượt **làm nhanh nhất** (submittedAt − startedAt), rồi lượt **nộp sớm nhất**.
- Sắp xếp: điểm giảm dần → thời gian làm tăng dần → giờ nộp tăng dần → (cuối cùng) tên theo kiểu Việt Nam (`compareVietnameseNames`) để thứ tự luôn ổn định.
- Hạng: đánh số liên tiếp 1, 2, 3… theo thứ tự trên (sau các tiêu chí phụ gần như không còn hòa).
- Kết quả cho học sinh: `{ top: LeaderboardEntry[] (tối đa 10), me: LeaderboardEntry | null, total: number }`, mỗi entry gồm `rank`, `name`, `score`, `durationSec`, `isMe`.
- Kết quả cho giáo viên: cùng hàm, gọi với `meId = null`.

### 4.3 Quyền xem (máy chủ, `src/lib/leaderboard-access.ts` hoặc trong truy vấn)
Học sinh thấy bảng xếp hạng của một bài giao khi **đồng thời**:
1. `assignment.showLeaderboard === true`;
2. học sinh có ít nhất một lượt **SUBMITTED** trong bài giao đó (điều này cũng bảo đảm học sinh có quyền vào bài: lượt làm chỉ tạo được qua `startAttempt` đã kiểm tra lớp).

Không thỏa thì hàm truy vấn trả `null` và **không đọc** điểm người khác khỏi CSDL.
Truy vấn chỉ `select` `studentId`, `score`, `startedAt`, `submittedAt` của lượt và `name` của học sinh (không email).

### 4.4 Giao diện
- **Học sinh** – trang `/student/attempt/[id]/result`, thêm khối dưới phần điểm:

```
Bảng xếp hạng                      32 bạn đã nộp
 1  Lê Minh An           9,75   12 phút
 2  Phạm Gia Bảo         9,50   20 phút
 …
10  Đỗ Mai Khanh         7,25   31 phút
──────────────────────────────────────────
Bạn hạng 14/32 · 6,50 điểm                 (dòng của mình tô nổi nếu nằm trong top 10)
```
  Bài tắt bảng xếp hạng: không hiện khối này (không có thông báo gì thêm).
- **Giáo viên** – trang kết quả bài giao `/teacher/assignments/[id]/results`: khối "Bảng xếp hạng (học sinh thấy top 10)" hiển thị top 10 và trạng thái bật/tắt.
- **Bật/tắt**:
  - Form tạo bài giao (`assignment-form.tsx`): ô tích "Hiện bảng xếp hạng cho học sinh (top 10 và hạng của mỗi bạn)", mặc định tích.
  - Trang chi tiết bài giao `/teacher/assignments/[id]`: nút "Ẩn bảng xếp hạng" / "Hiện bảng xếp hạng", Server Action `setLeaderboardVisible(assignmentId, visible)` làm giống `setAssignmentActive` (kiểm tra quyền qua `exam.ownerId` trong `where`).

### 4.5 Kiểm thử
- `leaderboard.test.ts`: chọn lượt đại diện; tie-break thời gian làm và giờ nộp; bỏ lượt chưa nộp / không điểm; top tối đa 10; `me` khi nằm ngoài top 10, trong top 10, chưa có lượt; `total`.
- `assignment-schemas.test.ts`: đọc ô `showLeaderboard` (tích → true, bỏ tích → false).
- Kiểm tra tay trên trình duyệt với dữ liệu demo: hs01 thấy bảng; hs10 (chưa làm) không thấy; giáo viên tắt → hs01 không còn thấy; 375px.
- Cập nhật `npm run test:integration` nếu có sẵn kiểm tra quyền truy cập theo từng loại dữ liệu: thêm trường hợp "chưa nộp không thấy bảng xếp hạng".

### 4.6 Dữ liệu demo
- `prisma/demo.ts`: để bảng xếp hạng có nội dung khi bảo vệ, cho vài học sinh demo làm thử 1–2 đề luyện tập (điểm khác nhau). Bài "đề thử THPT" (THUK33) tắt bảng xếp hạng để demo nút bật/tắt.

## 5. Để lại cho người làm
- Vị trí và kiểu dáng chính xác của khối trên hai trang, theo các `card` hiện có.
- Định dạng thời gian làm (dùng hàm định dạng hiện có nếu có).

## 5b. Bổ sung sau rà soát (người dùng đã chọn)
- **Đề luyện tập công khai xếp theo lần làm đầu tiên** (`LeaderboardMode = "first"`): đề luyện tập cho làm 20 lần và hiện đáp án ngay sau mỗi lần nộp, nếu tính lượt tốt nhất thì học sinh xem đáp án rồi làm lại thật nhanh là luôn đứng đầu. Bài giao của giáo viên vẫn xếp theo lượt điểm cao nhất (`"best"`). Thẻ bảng xếp hạng ghi rõ "xếp hạng theo lần làm đầu tiên".
- **Bài giao có từ trước khi thêm cột bị tắt bảng xếp hạng** (migration đặt `false` cho các dòng cũ); bài tạo mới mặc định bật.

## 6. Quyết định do Claude đưa ra (người dùng kiểm tra lại)
- Chỉ hiện khi học sinh đã nộp; tie-break thời gian làm rồi giờ nộp; áp dụng cả kho luyện tập.
- Học sinh đã bị xóa khỏi lớp nhưng có lượt nộp trước đó vẫn được tính trong bảng (giống bảng điểm hiện tại, dòng "extraStudents").
- Lượt quá hạn chưa được chốt "lười" chưa xuất hiện trong bảng cho đến khi được chốt (trang kết quả giáo viên đã tự chốt khi mở).
