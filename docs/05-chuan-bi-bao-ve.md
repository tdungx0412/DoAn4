# Chuẩn bị buổi bảo vệ và chạy bản thật trên máy

Hệ thống được thiết kế để chạy **ngay trên laptop** khi bảo vệ: không cần mạng, không phụ thuộc dịch vụ ngoài. Phông chữ và công thức toán đã được đóng gói sẵn khi build.

## 1. Chạy bản thật (production) trên máy

```powershell
npm run build
npm start
```

Mở http://localhost:3000. Bản thật nhanh và ổn định hơn `npm run dev`, nên dùng khi bảo vệ.

Khi khởi động bản thật, hệ thống tự kiểm tra cấu hình. Nếu `DATABASE_URL` hoặc `SESSION_SECRET` thiếu, còn là giá trị mẫu, hay khóa bí mật ngắn hơn 32 ký tự thì **dừng ngay kèm lời nhắc rõ ràng** thay vì chạy sai.

Địa chỉ kiểm tra nhanh: http://localhost:3000/api/health trả `{"status":"ok"}` khi máy chủ và MySQL đều ổn (trả 503 nếu MySQL hỏng, không lộ chi tiết).

> **Lưu ý khi mở từ điện thoại hoặc máy khác trong cùng mạng:** bản thật bật cờ `Secure` cho cookie đăng nhập. Trình duyệt chấp nhận cờ này với `http://localhost`, nhưng **từ chối** với địa chỉ mạng như `http://192.168.1.5:3000`, nên sẽ không đăng nhập được. Nếu cần demo trên điện thoại, dùng `npm run dev` (cookie không bật `Secure`) hoặc đặt HTTPS phía trước.

## 2. Checklist trước buổi bảo vệ

Làm từ chiều hôm trước, lặp lại lần cuối sáng hôm đó.

- [ ] MySQL đang chạy (Windows: `services.msc` → dịch vụ `MySQL80` ở trạng thái Running).
- [ ] File `.env` có `DATABASE_URL` đúng mật khẩu, có `?allowPublicKeyRetrieval=true` ở cuối, và `SESSION_SECRET` dài.
- [ ] `npm run db:demo` để đưa dữ liệu demo về trạng thái ban đầu (xóa mọi thay đổi do lần thử trước, kể cả mật khẩu). Nếu lệnh báo "Dừng lại: … học sinh thật" thì xem mục 4.
- [ ] `npm run build` rồi `npm start`, mở `/api/health` thấy `ok`.
- [ ] Đăng nhập `hs01@demo.local`, mở mục *Luyện tập*: thấy đủ 9 môn, làm thử một đề, nộp xong xem được đáp án, lời giải và bảng xếp hạng (đề Toán "Ứng dụng đạo hàm…" đã có 6 bạn); bấm **Luyện tiếp** ở đề đó: mở ở câu 11, đã đúng 8/10.
- [ ] Đăng nhập thử đủ 3 vai trò: `gv.hoa@demo.local`, `hs10@demo.local`, `hs01@demo.local` (mật khẩu `Demo@12345`).
- [ ] Chạy `npm test` và `npm run test:integration`, chụp màn hình kết quả (429 test, 130 kiểm tra, kiểm thử tải 100 học sinh) để đưa vào phần kiểm thử.
- [ ] Mở sẵn hai cửa sổ trình duyệt (giáo viên và học sinh), đã đăng nhập sẵn.
- [ ] Sạc đầy máy, cắm sạc khi trình bày, tắt thông báo hệ thống và chế độ tự khóa màn hình.
- [ ] Sao lưu cơ sở dữ liệu (mục 3) và sao chép thư mục dự án sang USB.

## 3. Sao lưu và phục hồi cơ sở dữ liệu

Sao lưu (đường dẫn `mysqldump` có thể khác tùy máy):

```powershell
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe" -u root -p luyenthi > luyenthi-backup.sql
```

Phục hồi vào một cơ sở dữ liệu trống:

```powershell
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p luyenthi < luyenthi-backup.sql
```

Với dữ liệu demo thì không cần sao lưu: `npm run db:demo` tạo lại trong vài giây.

## 4. Sự cố thường gặp

| Hiện tượng | Nguyên nhân và cách xử lý |
|---|---|
| Khởi động báo "Cấu hình chưa đúng" | Làm theo từng dòng thông báo: sửa `.env` |
| `/api/health` trả `error` hoặc trang báo lỗi kết nối | MySQL chưa chạy hoặc sai mật khẩu trong `DATABASE_URL`. Khởi động dịch vụ `MySQL80` |
| Lỗi `pool failed to retrieve a connection` / `RSA public key is not available` ngay sau khi bật lại máy | MySQL 8 cần lấy khóa RSA ở lần kết nối đầu. Thêm `?allowPublicKeyRetrieval=true` vào cuối `DATABASE_URL` trong `.env` (chỉ với MySQL ở localhost) |
| "Port 3000 is already in use" | Còn một máy chủ cũ đang chạy. `netstat -ano \| findstr :3000` rồi `taskkill /PID <số> /F` |
| Đăng nhập không được dù đúng mật khẩu | Bạn đang mở bằng địa chỉ mạng (mục 1), hoặc bị giới hạn số lần thử (đợi 15 phút hoặc khởi động lại máy chủ) |
| Quên mật khẩu tài khoản demo | `npm run db:demo` đặt lại về `Demo@12345` |
| `db:demo` / `db:practice` báo "Dừng lại: … lượt làm … của học sinh thật" | Có tài khoản không phải `@demo.local` (thường là tài khoản bạn tự tạo để thử) đã làm bài của giáo viên demo hoặc kho đề. Lệnh dừng để không xóa nhầm. Nếu các lượt đó không cần giữ: `npm run db:demo -- --force` (hoặc `npm run db:practice -- --force`) |
| Trang trắng hoặc lỗi lạ sau khi sửa mã | Xóa thư mục `.next` rồi `npm run build` lại |
| Đồng hồ làm bài hiện `--:--` mãi | Trang chưa nạp xong JavaScript: tải lại trang |

## 4b. Phương án dự phòng

- Chụp sẵn ảnh màn hình các bước chính (có sẵn trong slide) và quay video demo ngắn, phòng khi máy hoặc MySQL gặp sự cố.
- Giữ một bản sao lưu cơ sở dữ liệu và bản chạy trên USB.

## 5. Nếu sau này muốn đưa lên mạng (không làm trong đồ án này)

Hệ thống đã sẵn sàng về cấu hình (kiểm tra khi khởi động, `/api/health`, migration chạy được bằng `npx prisma migrate deploy`), nhưng cần đổi các điểm sau:

1. **Ảnh minh họa:** hiện lưu ở thư mục `uploads/` trên đĩa. Nền tảng không ghi được file (như Vercel) cần chuyển sang kho lưu trữ ngoài; chỉ cần sửa hai hàm `saveImage` và `readImage` trong `src/lib/storage.ts`.
2. **Giới hạn số lần thử:** đang lưu trong bộ nhớ tiến trình, kém hiệu quả khi chạy nhiều tiến trình. Chuyển sang lưu trong cơ sở dữ liệu hoặc dịch vụ ngoài.
3. **MySQL trực tuyến** và các biến môi trường `DATABASE_URL`, `SESSION_SECRET` (khóa ngẫu nhiên từ 32 ký tự trở lên).
4. **HTTPS** (cookie đăng nhập đã bật `Secure` ở bản thật; HSTS đã bật).
5. Chạy `npx prisma migrate deploy` (không dùng `migrate dev`) và đặt `/api/health` làm đường kiểm tra sức khỏe.
6. Cân nhắc bật chính sách chặn script (`script-src` với nonce) và đăng xuất các phiên cũ khi đổi mật khẩu.
