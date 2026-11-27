# Đặc tả chức năng – Website luyện thi trắc nghiệm THPT

Hình mẫu: Wayground (Quizizz). Phạm vi: chuỗi **tạo đề → giao bài → học sinh làm → xem kết quả**.

## 1. Mục tiêu và ngoài phạm vi

**Mục tiêu**
- Giáo viên soạn câu hỏi, ghép thành đề thi THPT, giao bài bằng mã tham gia.
- Học sinh làm bài có đồng hồ, nộp bài, xem điểm và đáp án.
- Giáo viên xem bảng điểm và thống kê câu hỏi sai nhiều.

**Ngoài phạm vi (không làm)**
- Chế độ chơi live nhiều người, chấm bài giấy, dashboard cho trường/quận, đồng bộ Google Classroom.
- Quản lý lớp học phức tạp (học sinh vào bài bằng mã, không cần lớp).
- AI sinh đề: chỉ làm nếu còn thời gian (mục 6).

## 2. Vai trò

| Vai trò | Mô tả |
|---|---|
| Giáo viên (TEACHER) | Soạn câu hỏi, tạo đề, giao bài, xem kết quả |
| Học sinh (STUDENT) | Vào bài bằng mã, làm bài, xem kết quả của mình |
| Quản trị (ADMIN) – tùy chọn | Quản lý người dùng, môn học. Có thể tạo sẵn bằng seed, không cần giao diện |

## 3. Dạng câu hỏi (theo cấu trúc đề THPT từ 2025)

| Mã | Dạng | Cách chấm |
|---|---|---|
| `SINGLE_CHOICE` | Phần I: 4 phương án A–D, chọn 1 | Đúng được trọn điểm của câu |
| `TRUE_FALSE` | Phần II: 1 câu có 4 ý a–d, mỗi ý chọn Đúng/Sai | Đúng 1 ý: 10%, 2 ý: 25%, 3 ý: 50%, 4 ý: 100% điểm của câu |
| `SHORT_ANSWER` | Phần III: trả lời ngắn (số) | So khớp với đáp án (chuẩn hóa dấu `,` và `.`) |

Tỉ lệ điểm cho dạng `TRUE_FALSE` lưu thành cấu hình, không viết cứng trong code.

Thang điểm bài thi: mặc định 10 điểm, chia theo trọng số điểm từng câu.

## 4. Chức năng chi tiết

### 4.1 Tài khoản
- F01 Đăng ký (chọn vai trò), đăng nhập, đăng xuất.
- F02 Xem và sửa hồ sơ, đổi mật khẩu.
- F03 Phân quyền: giáo viên và học sinh chỉ truy cập trang của mình.

### 4.2 Ngân hàng câu hỏi (giáo viên)
- F10 Thêm, sửa, xóa câu hỏi: nội dung, đáp án, giải thích, môn, chuyên đề, mức độ (nhận biết, thông hiểu, vận dụng, vận dụng cao).
- F11 Hỗ trợ công thức toán (KaTeX) và hình ảnh minh họa.
- F12 Tìm kiếm, lọc theo môn, chuyên đề, mức độ, dạng.
- F13 Import câu hỏi từ file Excel mẫu, có báo lỗi từng dòng.

### 4.3 Đề thi (giáo viên)
- F20 Tạo đề: chọn câu từ ngân hàng, sắp xếp thứ tự, đặt điểm từng câu.
- F21 Xem trước đề như học sinh sẽ thấy.
- F22 Nhân bản, sửa, xóa đề.

### 4.4 Giao bài (giáo viên)
- F30 Tạo bài giao từ một đề, gồm: thời gian làm (phút), thời gian mở và đóng, số lần làm tối đa, xáo trộn câu hỏi, xáo trộn đáp án, chế độ hiện đáp án (ngay sau nộp / sau khi đóng bài / không hiện).
- F31 Hệ thống sinh **mã tham gia** 6 ký tự và đường link.
- F32 Đóng/mở bài giao thủ công.

### 4.5 Làm bài (học sinh)
- F40 Nhập mã hoặc mở link, đăng nhập rồi vào bài.
- F41 Đồng hồ đếm ngược theo giờ máy chủ, hết giờ tự nộp.
- F42 Tự lưu đáp án mỗi khi chọn, mất mạng hoặc tải lại trang vẫn giữ.
- F43 Bảng điều hướng câu hỏi (câu đã làm, chưa làm, đánh dấu xem lại).
- F44 Nộp bài, chấm điểm tự động ở máy chủ.
- F45 Hạn chế gian lận cơ bản: chống nộp hai lần, ghi nhận số lần rời tab (chỉ ghi nhận, không khóa bài).

### 4.6 Kết quả
- F50 Học sinh xem điểm, từng câu đúng/sai, đáp án và giải thích (theo chế độ giáo viên chọn). Xem lịch sử các lần làm.
- F51 Giáo viên xem bảng điểm của một bài giao: danh sách học sinh, điểm, thời gian làm, số lần rời tab.
- F52 Giáo viên xem thống kê: điểm trung bình, phân bố điểm, tỉ lệ đúng từng câu, danh sách câu sai nhiều.
- F53 Xuất bảng điểm ra Excel.

## 5. Yêu cầu phi chức năng
- Chạy tốt trên điện thoại và máy tính (responsive).
- Mật khẩu băm bằng bcrypt. Đáp án đúng **không bao giờ** gửi xuống trình duyệt khi học sinh đang làm bài.
- Chấm điểm và kiểm tra thời gian chỉ thực hiện ở máy chủ.
- Hỗ trợ khoảng 100 học sinh làm cùng lúc cho một bài (đủ cho demo).
- Giao diện tiếng Việt.

## 6. Mở rộng nếu còn thời gian (ưu tiên giảm dần)
1. Chế độ luyện tập: làm từng câu, xem đáp án ngay.
2. Bảng xếp hạng cho bài giao.
3. AI sinh câu hỏi từ đoạn văn bản (Claude API).

## 7. Thứ tự ưu tiên (MVP)
- **Bắt buộc:** F01, F03, F10, F20, F30, F31, F40–F44, F50–F51.
- **Nên có:** F02, F11–F13, F21, F43, F52, F53.
- **Có thể bỏ:** F22, F32, F45.
