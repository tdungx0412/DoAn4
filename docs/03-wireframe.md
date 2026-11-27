# Wireframe (dạng text)

## Sơ đồ trang

```
Công khai:   /  (giới thiệu)   /login   /register   /join (nhập mã)
Giáo viên:   /teacher                      Tổng quan
             /teacher/classes              Danh sách lớp
             /teacher/classes/[id]         Chi tiết lớp: thành viên, bài giao, điểm
             /teacher/questions            Ngân hàng câu hỏi
             /teacher/questions/new        Soạn câu hỏi
             /teacher/exams                Danh sách đề
             /teacher/exams/[id]           Soạn/sửa đề
             /teacher/assignments          Danh sách bài giao
             /teacher/assignments/[id]     Kết quả và thống kê
Học sinh:    /student                      Bài của tôi và lịch sử
             /student/classes              Lớp của tôi + nhập mã lớp
             /student/classes/[id]         Bài được giao trong lớp
             /student/attempt/[id]         Làm bài
             /student/attempt/[id]/result  Xem kết quả
```

## W1. Trang nhập mã (/join)

```
+--------------------------------------------+
|  [Logo]                     [Đăng nhập]    |
|                                            |
|        Nhập mã bài thi để bắt đầu          |
|        +----------------------+            |
|        |  A B C 1 2 3         |  [Vào thi] |
|        +----------------------+            |
+--------------------------------------------+
```

## W2. Soạn câu hỏi (giáo viên)

```
+-----------------------------------------------------------+
| Soạn câu hỏi                                              |
| Môn [Toán v]  Dạng [Chọn 1 / Đúng-Sai / Trả lời ngắn v]  |
| Chuyên đề [__________]  Mức độ [Thông hiểu v]            |
| Nội dung:                                                 |
| +-------------------------------------------------------+ |
| | Cho hàm số $y = x^2 - 4x + 3$. Giá trị nhỏ nhất ...   | |
| +-------------------------------------------------------+ |
| [Chèn ảnh]            Xem trước công thức: ........       |
| Đáp án:                                                   |
|  (•) A [__________]   ( ) B [__________]                  |
|  ( ) C [__________]   ( ) D [__________]                  |
| Giải thích: [_______________________________]            |
|                        [Hủy]   [Lưu]   [Lưu và thêm mới]  |
+-----------------------------------------------------------+
```

## W3. Soạn đề (giáo viên)

```
+---------------------------+--------------------------------+
| Ngân hàng câu hỏi         | Đề: [Toán – Đề thử số 1]       |
| [Tìm...] Môn[v] Mức độ[v] | Tổng: 22 câu   10 điểm         |
| [+] Câu 101 - Hàm số ...  | 1. Câu 101 ........ [2.5đ] [x]|
| [+] Câu 102 - Mũ-log ...  | 2. Câu 205 ........ [0.25đ][x] |
| [+] Câu 103 - Hình học ...| ... (kéo thả đổi thứ tự)       |
|                           |        [Xem trước]  [Lưu đề]   |
+---------------------------+--------------------------------+
```

## W4. Tạo bài giao

```
+--------------------------------------------------+
| Giao bài: Toán – Đề thử số 1                     |
| Giao cho: (•) Lớp [12A1 – Toán v]                |
|           ( ) Mở cho mọi người có mã             |
| Thời gian làm   [90] phút                        |
| Mở lúc [2026-12-01 07:00]  Đóng lúc [2026-12-05] |
| Số lần làm tối đa [1]                            |
| [x] Xáo trộn câu hỏi   [x] Xáo trộn đáp án       |
| Hiện đáp án: (•) Sau khi nộp ( ) Sau khi đóng    |
|              ( ) Không hiện                      |
|                              [Hủy]  [Tạo bài giao]|
+--------------------------------------------------+
Sau khi tạo:  Mã tham gia:  K7P2QX    Link: .../join?code=K7P2QX
```

## W5. Làm bài (học sinh)

```
+-----------------------------------------------------------+
| Toán – Đề thử số 1                      Còn lại: 87:42    |
+----------------------------------+------------------------+
| Câu 3 / 22                       | Bảng câu hỏi           |
| Cho hàm số ...                   | [1][2][3][4][5][6]     |
|                                  | [7][8][9][10][11][12]  |
|  ( ) A. ...                      | ...                    |
|  (•) B. ...                      | Xanh: đã làm           |
|  ( ) C. ...                      | Xám: chưa làm          |
|  ( ) D. ...                      | Vàng: đánh dấu xem lại |
|                                  |                        |
| [Câu trước] [Đánh dấu] [Câu sau] |      [Nộp bài]         |
+----------------------------------+------------------------+
Câu Đúng/Sai: a) ... (Đúng/Sai)  b) ... (Đúng/Sai) ...
Câu trả lời ngắn: [ ________ ]
```

## W6. Kết quả của học sinh

```
+-----------------------------------------------+
| Kết quả: 8.25 / 10        Thời gian: 61 phút  |
| Đúng 18 / 22 câu                              |
| Câu 1 ✔   Câu 2 ✘ (bạn chọn C, đáp án B)      |
|   Giải thích: ...                             |
| ...                          [Làm lại]        |
+-----------------------------------------------+
```

## W7. Kết quả của giáo viên

```
+------------------------------------------------------------+
| Bài giao: Toán – Đề thử số 1   Mã: K7P2QX   [Xuất Excel]   |
| Tab: [Bảng điểm] [Thống kê câu hỏi]                        |
| Đã nộp 32/35   TB 6.8   Cao nhất 9.75   Thấp nhất 3.0      |
| Phân bố điểm:  0-2 | 2-4 ## | 4-6 ##### | 6-8 ######## ... |
| Học sinh      Điểm   Thời gian   Rời tab                   |
| Nguyễn A      8.25   61'         0                         |
| Trần B        6.50   88'         4                         |
| Câu sai nhiều nhất: Câu 17 (62% sai), Câu 9 (55% sai) ...  |
+------------------------------------------------------------+
```

## W8. Chi tiết lớp (giáo viên)

```
+------------------------------------------------------------+
| Lớp 12A1 – Toán   2026-2027       [Sửa] [Lưu trữ]          |
| Mã lớp: H4K9ZT  [Sao chép] [Đặt lại mã]  Cho vào: [Bật v] |
| Cách vào: (•) Tự động  ( ) Giáo viên duyệt                 |
| Tab: [Thành viên] [Bài giao] [Bảng điểm lớp]               |
|                                                            |
| Chờ duyệt (2):  Lê C [Duyệt] [Từ chối]                     |
|                 Phạm D [Duyệt] [Từ chối]                   |
| Thành viên (35):                                           |
|  Nguyễn A   nguyena@...        [Xóa khỏi lớp]              |
|  Trần B     tranb@...          [Xóa khỏi lớp]              |
|                                      [+ Giao bài cho lớp]  |
+------------------------------------------------------------+
```

## W9. Lớp của tôi (học sinh)

```
+--------------------------------------------+
| Lớp của tôi              Mã lớp [______][Vào]|
| 12A1 – Toán   GV: Cô Hoa   2 bài chưa làm  |
| 12A2 – Lý     GV: Thầy Nam 0 bài chưa làm  |
|   -> Bấm vào lớp để xem bài:                |
|   Đề thử số 1   Hạn 05/12   [Làm bài]      |
|   Đề 15 phút    Đã làm 8.0  [Xem kết quả]  |
+--------------------------------------------+
```

## Quy ước giao diện
- Màu chính xanh dương, màu nhấn cam cho nút chính, nền sáng.
- Cỡ chữ đủ lớn để đọc trên điện thoại. Nút bấm tối thiểu 44 px.
- Công thức toán hiển thị bằng KaTeX.
