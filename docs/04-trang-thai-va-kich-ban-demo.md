# Trạng thái thực hiện và kịch bản bảo vệ

Tài liệu này đối chiếu **đặc tả ban đầu** (`01-dac-ta-chuc-nang.md`) với **sản phẩm thực tế**, ghi lại các điểm khác so với thiết kế, kết quả kiểm thử, kịch bản demo và các câu hỏi hội đồng hay hỏi.

## 1. Chức năng: đặc tả so với thực tế

| Mã | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| F01 | Đăng ký, đăng nhập, đăng xuất | Xong | Có giới hạn số lần thử, quay lại link đang vào sau khi đăng nhập |
| F02 | Sửa hồ sơ, đổi mật khẩu | Xong | Trang `/account`; đổi mật khẩu phải nhập mật khẩu hiện tại |
| F03 | Phân quyền giáo viên/học sinh | Xong | Hai lớp: `proxy.ts` (nhanh, theo cookie) và `requireRole` (đọc CSDL) |
| F10 | Thêm, sửa, xóa câu hỏi | Xong | Xóa mềm; câu trong đề đã giao thì khóa sửa, có "Nhân bản" |
| F11 | Công thức toán, ảnh | Xong | KaTeX có xem trước; ảnh tối đa 2MB, nhận diện theo nội dung thật |
| F12 | Tìm kiếm, lọc | Xong | Lọc theo môn, dạng, mức độ, chuyên đề; phân trang |
| F13 | Nhập câu hỏi từ Excel, Word, PDF | Xong | Excel: tất cả hoặc không, báo lỗi từng dòng. Word/PDF (đề tự gõ, câu chọn 1 đáp án): tự nhận đáp án tô màu/gạch chân/"Đáp án: B"/bảng đáp án, xem trước rồi mới lưu, tạo luôn đề. Chống trùng, chống bom nén, nhận loại file theo nội dung |
| F20 | Tạo đề, chia điểm | Xong | **Khác thiết kế:** đổi thứ tự bằng nút lên/xuống thay vì kéo thả (dùng tốt hơn trên điện thoại) |
| F21 | Xem trước đề | Xong | Có công tắc hiện đáp án |
| F22 | Nhân bản, xóa đề | Xong | Đề đã giao thì khóa danh sách câu và điểm, không xóa được |
| F30 | Tạo bài giao | Xong | Giờ mở/đóng theo giờ Việt Nam, xáo trộn, chế độ hiện đáp án |
| F31 | Mã tham gia và link | Xong | Trang `/join`, sao chép mã và link |
| F32 | Đóng/mở thủ công | Xong | Đóng thủ công không cắt ngang lượt đang làm dở |
| F40–F44 | Vào bài, đồng hồ, tự lưu, bảng câu, nộp và chấm | Xong | Hạn nộp do máy chủ quyết định; tự nộp khi hết giờ |
| F45 | Ghi nhận rời tab | Xong | Chỉ ghi nhận, không khóa bài; thông báo rõ cho học sinh |
| F50 | Học sinh xem kết quả | Xong | Xem lại từng câu theo chế độ hiện đáp án; lịch sử các lần làm |
| F51 | Bảng điểm giáo viên | Xong | Điểm đại diện là điểm cao nhất |
| F52 | Thống kê | Xong | Phân bố điểm, tỉ lệ đúng từng câu, đáp án hay bị chọn nhầm |
| F53 | Xuất Excel | Xong | Chống công thức độc |
| F60–F65 | Lớp học | Xong | Mã lớp, duyệt, lưu trữ, đặt lại mã, bảng điểm lớp |

**Phần mở rộng (mục 6 đặc tả):**
- **Đã làm:** kho đề luyện tập có sẵn (9 môn × 2 chủ đề × 40 câu, mục *Luyện tập* của học sinh, xem đáp án ngay sau mỗi lần nộp); **bảng xếp hạng** cho bài giao (học sinh đã nộp thấy top 10 và hạng của mình, giáo viên bật/tắt từng bài); **luyện từng câu** (sau khi nộp đề luyện tập một lần: chọn là biết đúng/sai kèm lời giải, tiến độ lưu lại).
- **Không làm:** AI sinh câu hỏi.
**Không làm (đã nêu ở phạm vi):** giao diện quản trị, chế độ chơi live, chấm bài giấy, tích hợp Google Classroom.

## 2. Điểm khác so với thiết kế ban đầu

1. **Thêm lớp học** (ban đầu không có) theo yêu cầu bổ sung: bảng `Class`, `ClassMember`, bài giao có thể gắn lớp.
2. **MySQL thay cho PostgreSQL** (máy đã có sẵn MySQL).
3. **Tự làm đăng nhập bằng JWT** thay vì Auth.js, theo hướng dẫn chính thức của Next.js 16.
4. **Thêm cột `Attempt.attemptNo` kèm ràng buộc duy nhất** để chặn mở nhiều tab bấm "Bắt đầu" cùng lúc làm vượt số lần tối đa.
5. **Đổi thứ tự câu bằng nút lên/xuống** thay cho kéo thả.
6. **Chấm "lười":** lượt quá hạn được chốt ở lần truy cập kế tiếp, không cần tác vụ chạy nền (không phụ thuộc cron).

## 3. Kiểm thử

| Loại | Số lượng | Cách chạy | Bao gồm |
|---|---|---|---|
| Test đơn vị | 501 test, 39 tệp | `npm test` | Chấm điểm, hạn nộp, xáo trộn, kiểm tra đáp án, quyền xem đáp án, thống kê, giờ Việt Nam, chống open redirect, giới hạn số lần thử, nhập Excel, nhận diện câu hỏi trong đề Word/PDF (có file đề thật 150 câu), chống công thức độc, chống bom nén |
| Kiểm thử tích hợp | 152 kiểm tra | `npm run test:integration` | Chạy trên MySQL thật: làm bài, hết giờ, chạy song song, rò rỉ đáp án theo 3 chế độ, quyền truy cập chéo, bảng điểm, quyền xem bảng xếp hạng, luyện từng câu (không lộ đáp án câu chưa làm, chốt câu trả lời đầu, hai tab cùng lúc), nhập đề Word (nhập lại không tạo câu trùng, giáo viên khác có dữ liệu riêng, một câu sai thì không lưu câu nào) |
| Kiểm thử tải | 100 học sinh × đề 40 câu | `npm run test:load` | Cùng bắt đầu, cùng lưu 4.000 câu, cùng nộp lúc hết giờ; chấm lại độc lập để chắc điểm không lệch. Kết quả ở mục 3.1 |
| Kiểm thử trình duyệt | thủ công, ghi lại trong lịch sử commit | – | Luồng đầy đủ giáo viên và học sinh, tấn công (lượt của người khác, lưu sau hạn, nộp hai lần, id giả, open redirect), rà soát tự động giao diện 375px |

### 3.1 Kiểm thử tải và tối ưu

Đo trên máy cá nhân (MySQL 8, một tiến trình Node), gọi thẳng các hàm xử lý ở máy chủ (không tính mạng và dựng giao diện):

| Chỉ số (100 học sinh, đề 40 câu) | Trước tối ưu | Sau tối ưu |
|---|---|---|
| Bài nộp thành công khi cả lớp nộp cùng lúc | **40/100** (60 bài lỗi P2028: giao dịch chờ kết nối quá 2 giây) | **100/100**, điểm khớp 100% khi chấm lại |
| Thời gian nộp một bài (p95) | 2,5 giây (khi không lỗi) | 1,1 giây |
| Lưu một câu (trung bình) | ~0,5 giây | ~0,5 giây |
| 300 học sinh nộp cùng lúc | – | 300/300, xong trong 3,8 giây |

- **Lưu một câu 0,5 giây là kịch bản cực đoan**: 100 học sinh bấm liên tục không nghỉ (4.000 lần lưu trong 20 giây, khoảng 200 lần/giây). Một học sinh lưu riêng lẻ chỉ mất ~13 ms; thực tế mỗi học sinh vài chục giây mới chọn một đáp án.
- **Sửa:** chấm bài ghi gộp (tạo một lần các câu chưa có bản ghi, gom các câu cùng điểm vào một lệnh cập nhật: đề 40 câu từ ~40 lệnh còn ~3-6 lệnh, khóa dòng ngắn hơn) và cho giao dịch chờ kết nối tối đa 15 giây thay vì 2 giây.
- **Đã thử và bỏ:** tăng số kết nối CSDL từ 10 lên 20 không nhanh hơn (nút thắt không nằm ở số kết nối), nên giữ mặc định.
- **Trang chủ giáo viên:** trước đây tải MỌI bài giao kèm MỌI lượt làm chỉ để đếm bài đang mở; nay lọc bài đang mở ngay trong truy vấn và để CSDL đếm (đã so kết quả trước/sau trên dữ liệu demo: giống hệt).
- **Chỉ mục:** chạy EXPLAIN trên 3.000 câu hỏi và 300 lượt làm; chỉ ngân hàng câu hỏi phải đọc ~1.500 dòng rồi sắp xếp lại. Thêm chỉ mục `Question(authorId, deletedAt, createdAt)`: 7,4 ms còn 1,3 ms. Các truy vấn khác đã dùng chỉ mục sẵn có nên không thêm.
- **Trang làm bài nhẹ hơn:** công thức KaTeX được dựng sẵn ở máy chủ, trình duyệt của học sinh không còn tải thư viện KaTeX (~265 KB). Trang soạn câu hỏi vẫn dùng KaTeX ở trình duyệt để xem trước khi gõ.

Những lỗi thật được tìm ra nhờ kiểm thử (đáng kể khi bảo vệ):
- Vòng lặp nộp bài vô hạn do `redirect()` trong Server Action gọi từ trình duyệt (tìm ra nhờ đọc nhật ký máy chủ).
- Email có dấu cách thừa bị báo sai (thứ tự kiểm tra của Zod 4).
- Trang chủ giáo viên bị tràn ngang ở 375px (lưới CSS).
- Form bị React 19 xóa trắng khi báo lỗi (giữ lại email, họ tên, nội dung câu hỏi).

## 4. Kịch bản demo (khoảng 12 phút)

Chuẩn bị: `npm run db:demo`, `npm run dev`. Mở hai cửa sổ trình duyệt (hoặc một cửa sổ thường và một cửa sổ ẩn danh).

**A. Giáo viên (`gv.hoa@demo.local`, 4 phút)**
1. Trang tổng quan: số liệu, học sinh chờ duyệt, bài đang mở.
2. Lớp 12A1: duyệt học sinh `hs11`, xem mã lớp.
3. Câu hỏi: xem câu có công thức KaTeX; soạn nhanh một câu Đúng/Sai; **nhập từ Excel** bằng file mẫu (cho thấy báo lỗi từng dòng nếu sửa sai một ô); **nhập đề Word** `150cauhoiTN.docx` (có trong `src/lib/doc-import/__fixtures__/`): xem trước 150 câu, đáp án tô vàng được nhận đủ, câu 6 có ghi chú "đã tự sửa", tích "Tạo luôn đề thi" rồi bấm Nhập.
4. Đề thi: mở "Đề thử THPT số 1": thêm câu, đổi thứ tự, "Chia đều thành 10 điểm", xem trước.
5. Giao bài: tạo bài mới cho lớp, đặt giờ đóng, lấy mã và link.

**B. Học sinh (`hs10@demo.local`, 4 phút)**
1. Nhập mã `BAKT22`: xem thông tin bài rồi bắt đầu.
2. Làm vài câu (chọn 1, Đúng/Sai, trả lời ngắn). Chỉ ra: đồng hồ, "Đã lưu", bảng câu hỏi, đánh dấu xem lại.
3. **Tải lại trang:** đáp án và thời gian còn lại vẫn giữ nguyên.
4. Nộp bài, xem điểm và **bảng xếp hạng** (top 10, dòng của mình tô nổi), bấm "Xem lại bài làm" (chế độ hiện đáp án ngay).
5. Đăng nhập `hs01`, mục **Luyện tập** → đề Toán "Ứng dụng đạo hàm…" → **Luyện tiếp** (đã luyện 10/40): chọn đáp án, thấy ngay đúng/sai và lời giải; tải lại trang vẫn giữ tiến độ.

**C. Quay lại giáo viên (2 phút)**
1. Bảng điểm bài `BAKT22`: bài vừa nộp xuất hiện, phân bố điểm, câu sai nhiều nhất.
2. Bảng điểm lớp, bấm **Tải Excel**.
3. Mở chi tiết bài `THUK33`: bảng xếp hạng đang ẩn, bấm **Hiện bảng xếp hạng** (giáo viên quyết định bài nào cho học sinh thi đua).

**D. Bảo mật (2 phút, chọn 1–2 ý)**
- Mở bài `THUK33` (hiện đáp án sau khi đóng) bằng `hs01`: sau khi nộp không có nút "Xem lại"; mở "Xem nguồn trang" tìm không thấy đáp án.
- Đăng nhập sai mật khẩu 11 lần: bị chặn tạm thời.
- Dán địa chỉ bài của người khác: 404.

## 5. Câu hỏi hội đồng hay hỏi

**Luyện từng câu có làm lộ đáp án hay gian lận bảng xếp hạng không?**
Máy chủ chỉ trả đáp án và lời giải của câu học sinh **vừa trả lời** (câu chưa làm đi qua danh sách trắng `buildQuestionViews`). Trả lời một lần là chốt (ràng buộc duy nhất trong CSDL, hai tab cùng gửi vẫn chỉ một dòng). Chế độ này chỉ mở **sau khi đã nộp đề một lần**, nên lần làm đầu (lần được tính vào bảng xếp hạng) luôn diễn ra trước khi thấy đáp án. Luyện từng câu lưu ở bảng riêng `PracticeAnswer`, không tạo lượt làm, không đổi điểm hay bảng xếp hạng. Có kiểm tra tích hợp cho từng điều (`scripts/integration.ts` mục 12).

**Bảng xếp hạng có làm lộ điểm của học sinh không?**
Hạn chế tối đa: chỉ học sinh **đã nộp** bài đó mới thấy, chỉ thấy **top 10** và hạng của chính mình (bạn điểm thấp không bị nêu tên), chỉ có tên và điểm (không email). Giáo viên tắt được từng bài; khi tắt, máy chủ không đọc điểm người khác. Bài giao có từ trước khi có tính năng này mặc định bị tắt. Ở đề luyện tập (cho làm nhiều lần, hiện đáp án ngay) bảng chỉ tính **lần làm đầu tiên**, nên không thể xem đáp án rồi làm lại để leo hạng. Có kiểm tra tích hợp cho từng điều kiện (`scripts/integration.ts` mục 11).

**Làm sao học sinh không xem được đáp án khi đang làm bài?**
Dữ liệu gửi xuống được lọc theo *danh sách trắng* (`attempt-view.ts`): chỉ chép các trường được phép, không có `isCorrect` hay đáp án trả lời ngắn. Truy vấn CSDL cũng không chọn các cột đó. Có test và kiểm tra tích hợp quét HTML và dữ liệu trang để bảo đảm.

**Học sinh đổi giờ máy tính để làm lâu hơn thì sao?**
Hạn nộp lưu ở máy chủ (`Attempt.deadlineAt`). Đồng hồ trên màn hình chỉ để hiển thị và đã bù độ lệch với giờ máy chủ. Lưu hoặc nộp sau hạn quá 5 giây bị máy chủ từ chối.

**Nộp bài hai lần, hoặc lưu đáp án đúng lúc đang nộp thì điểm có sai không?**
Không. Chấm điểm trong một giao dịch có khóa dòng `SELECT ... FOR UPDATE`: chỉ một tiến trình chấm, các tiến trình khác thấy bài đã nộp. Đã kiểm thử song song 12 lần lưu cùng lúc với một lần nộp: điểm luôn khớp với đáp án đang lưu.

**Mở hai tab bấm "Bắt đầu" cùng lúc để làm thêm lượt?**
Ràng buộc duy nhất `(assignmentId, studentId, attemptNo)` ở tầng CSDL chặn. Đã thử 8 yêu cầu song song: chỉ tạo đúng 1 lượt.

**Giáo viên A có xem được dữ liệu của giáo viên B không?**
Không. Quyền sở hữu nằm ngay trong câu truy vấn (`where` có `ownerId`/`teacherId`), người khác nhận 404 như không tồn tại. Có kiểm tra tích hợp cho từng loại dữ liệu.

**Đọc đề Word/PDF tự gõ thế nào? Đọc sai thì sao?**
Đọc file thành các dòng kèm định dạng, nhận "Câu N" và phương án A–D theo đúng thứ tự (dòng không khớp thì nối vào phần trước, nên câu bị ngắt dòng vẫn đúng). Đáp án lấy từ dòng "Đáp án: B", bảng đáp án cuối đề, hoặc phương án duy nhất được tô màu/gạch chân/in đậm. Hệ thống **không đoán**: không thấy đáp án hoặc các nguồn mâu thuẫn thì gắn cờ đỏ, giáo viên phải chọn. Không lưu gì cho tới khi giáo viên xem trước và bấm Nhập; lúc đó máy chủ kiểm tra lại toàn bộ bằng đúng bộ kiểm tra của Excel. Có test với một file đề thật 150 câu (khớp đủ 150 đáp án, đối chiếu tay 12 câu).

**Tên học sinh là công thức độc thì file Excel có nguy hiểm không?**
Mọi chữ người dùng nhập đều qua `safeCell()`, thêm dấu nháy vào ô bắt đầu bằng `= + - @`. Đã đọc lại file thật: 0 ô là công thức hoặc siêu liên kết.

**Vì sao câu hỏi trong đề đã giao không sửa được?**
Đáp án của học sinh lưu theo id đáp án; sửa câu hỏi sẽ tạo lại đáp án và làm sai các bài đã chấm. Thay vào đó có chức năng "Nhân bản".

**Chế độ "hiện đáp án" hoạt động thế nào khi cho làm nhiều lần hoặc tạm đóng bài?**
"Ngay sau khi nộp" chỉ hiện khi học sinh đã dùng hết lượt (hoặc bài đã đóng hẳn), nếu không học sinh xem đáp án ở lượt 1 rồi làm lại lấy 10 điểm. "Sau khi đóng" chỉ tính khi quá giờ đóng; tạm đóng không tính vì lúc đó bạn khác có thể vẫn đang làm dở và giáo viên có thể mở lại bài. Hai lỗi này được tìm ra khi tự rà soát lại mã và có kiểm tra tích hợp riêng.

**Giới hạn số lần đăng nhập sai có bị vượt bằng cách gửi nhiều yêu cầu cùng lúc không?**
Không. Lần thử được ghi nhận ngay lúc kiểm tra (`RateLimiter.consume`), trước khi băm mật khẩu; đăng nhập đúng thì hoàn lại. Cách cũ (ghi nhận sau khi biết sai) để hở khoảng thời gian băm mật khẩu cho các yêu cầu song song cùng lọt qua.

**Hệ thống chịu được bao nhiêu học sinh làm cùng lúc?**
Đã kiểm thử tải 100 học sinh cùng làm đề 40 câu và cùng nộp lúc hết giờ: 100/100 bài nộp thành công, điểm khớp khi chấm lại độc lập; thử 300 học sinh cũng không lỗi. Chính kiểm thử này tìm ra lỗi 60/100 bài nộp hỏng khi nộp cùng lúc, đã sửa (xem mục 3.1).

**Hạn chế lớn nhất của hệ thống?**
Giới hạn số lần thử lưu trong bộ nhớ (kém hiệu quả khi nhiều tiến trình), ảnh lưu trên đĩa máy chủ (cần kho ngoài khi deploy), chưa có quên mật khẩu qua email. Đây là các việc ghi rõ cho Giai đoạn 7.
