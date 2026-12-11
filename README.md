# Luyện thi THPT – Website luyện thi trắc nghiệm online

Đồ án 4: hệ thống để **giáo viên** tạo lớp, soạn câu hỏi, ra đề và giao bài; **học sinh** vào lớp bằng mã, làm bài có đồng hồ, nộp bài và xem kết quả. Lấy [Wayground (Quizizz)](https://wayground.com/) làm hình mẫu, giao diện tiếng Việt, đề thi theo cấu trúc THPT.

## Chức năng

| Vai trò | Làm được gì |
|---|---|
| **Giáo viên** | Tạo lớp (mã lớp, duyệt học sinh); soạn câu hỏi 3 dạng (chọn 1 đáp án, Đúng/Sai 4 ý, trả lời ngắn) có công thức toán và ảnh; nhập hàng loạt từ Excel, Word hoặc PDF (đề có sẵn đáp án, xem trước rồi mới lưu); ghép đề, chia điểm, xem trước; giao bài cho lớp hoặc bằng mã; xem bảng điểm, thống kê từng câu, bảng điểm cả lớp; xuất Excel |
| **Học sinh** | Vào lớp bằng mã; vào bài bằng mã hoặc link; làm bài có đồng hồ, tự lưu từng câu, tự nộp khi hết giờ; xem điểm, xem lại đáp án (theo chế độ giáo viên chọn), lịch sử làm bài |
| **Mọi người** | Đăng ký, đăng nhập, sửa họ tên, đổi mật khẩu |

Chấm điểm câu Đúng/Sai theo thang đề THPT: đúng 1 / 2 / 3 / 4 ý được 10% / 25% / 50% / 100% điểm câu.

## Công nghệ

Next.js 16 (App Router) · TypeScript · MySQL 8 + Prisma 7 · Tailwind CSS 4 · KaTeX · Zod 4 · Vitest · ExcelJS · unpdf.
Đăng nhập tự xây dựng: mật khẩu băm bcrypt, phiên là JWT trong cookie `httpOnly`.

## Cài đặt và chạy

**Cần có:** Node.js 20 trở lên, MySQL 8.

```powershell
npm install
```

1. Tạo cơ sở dữ liệu (chạy trong MySQL Workbench hoặc dòng lệnh `mysql`):

   ```sql
   CREATE DATABASE luyenthi CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. Sao chép `.env.example` thành `.env` rồi điền hai giá trị:

   - `DATABASE_URL` – ví dụ `mysql://root:MAT_KHAU@localhost:3306/luyenthi?allowPublicKeyRetrieval=true` (tham số cuối cần cho MySQL 8 sau khi máy khởi động lại; chỉ dùng với localhost)
   - `SESSION_SECRET` – chuỗi ngẫu nhiên dài. Tạo bằng:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

3. Tạo bảng và nạp danh sách môn học:

   ```powershell
   npx prisma migrate deploy
   npm run db:seed
   ```

4. Chạy:

   ```powershell
   npm run dev
   ```

   Mở http://localhost:3000.

### Dữ liệu demo (để thử hoặc bảo vệ đồ án)

```powershell
npm run db:demo
```

Tạo giáo viên, 12 học sinh, lớp, 14 câu hỏi Toán, 3 đề, 4 bài giao và kết quả có sẵn, kèm **kho đề luyện tập** 18 đề (9 môn × 2 chủ đề × 40 câu) mà học sinh nào cũng làm được ở mục *Luyện tập*. Mật khẩu mọi tài khoản demo: `Demo@12345`.

| Tài khoản | Ghi chú |
|---|---|
| `gv.hoa@demo.local` | Giáo viên có đủ dữ liệu |
| `gv.nam@demo.local` | Giáo viên khác (để thấy dữ liệu tách biệt) |
| `hs01@demo.local` … `hs12@demo.local` | `hs01` giỏi, `hs08` yếu, `hs09` đang làm dở, `hs10` chưa làm, `hs11` chờ duyệt vào lớp, `hs12` ngoài lớp |

Mã lớp `MATH22`. Mã bài: `BAKT22` (kiểm tra 15 phút), `THUK33` (đề thử 90 phút), `ETAP44` (mở cho mọi người), `KTCU55` (đã đóng). Xóa dữ liệu demo: `npm run db:demo:clear`. **Chỉ dùng trên máy của bạn.**

### Chạy bản thật trên máy

```powershell
npm run build
npm start
```

Khi khởi động, hệ thống tự kiểm tra `.env` và dừng kèm lời nhắc nếu cấu hình sai. Kiểm tra nhanh: http://localhost:3000/api/health. Xem [docs/05-chuan-bi-bao-ve.md](docs/05-chuan-bi-bao-ve.md) để có checklist chuẩn bị buổi bảo vệ, sao lưu, sự cố thường gặp.

## Lệnh thường dùng

| Lệnh | Việc làm |
|---|---|
| `npm run dev` | Chạy chế độ phát triển |
| `npm run build` / `npm start` | Build và chạy bản thật |
| `npm test` | Test đơn vị (Vitest) |
| `npm run test:integration` | Kiểm thử tích hợp trên CSDL thật (152 kiểm tra: chấm điểm, nhập đề Word, hết giờ, chạy song song, rò rỉ đáp án, quyền truy cập) |
| `npm run test:load` | Kiểm thử tải: 100 học sinh cùng làm đề 40 câu, cùng nộp lúc hết giờ (đo thời gian, kiểm tra điểm không lệch) |
| `npm run lint` · `npm run typecheck` | Kiểm tra mã và kiểu |
| `npm run db:migrate` | Tạo migration mới khi sửa `prisma/schema.prisma` |
| `npm run db:demo` · `db:demo:clear` | Tạo / xóa dữ liệu demo (dừng lại nếu học sinh thật đã làm bài của tài khoản demo; thêm `-- --force` để vẫn chạy) |
| `npm run db:practice` · `db:practice:clear` | Nạp lại / xóa riêng kho đề luyện tập (cùng chốt chặn, cùng `-- --force`) |

Các script kiểm thử và demo chỉ tạo và xóa dữ liệu có email đuôi `@demo.local`, `@itest.local` hoặc `@load.local`, không đụng dữ liệu thật và từ chối chạy khi `NODE_ENV=production`.

## Cấu trúc

```
src/app/            Các trang và Server Actions (teacher/, student/, join/, account/, api/)
src/lib/            Logic nghiệp vụ: chấm điểm, hạn nộp, thống kê, nhập Excel, giới hạn số lần thử...
src/components/     Thành phần giao diện dùng chung
prisma/             schema.prisma, migrations, seed.ts (môn học), demo.ts (dữ liệu demo)
scripts/            Kiểm thử tích hợp
docs/               Đặc tả, thiết kế CSDL, wireframe, trạng thái thực hiện và kịch bản demo
```

Quy ước và các bài học kỹ thuật nằm trong [CLAUDE.md](CLAUDE.md). Tài liệu chi tiết: [docs/](docs/).

## Bảo mật (tóm tắt)

- Đáp án đúng **không bao giờ** gửi xuống trình duyệt khi đang làm bài; ở trang xem lại chỉ đọc đáp án ra khỏi CSDL khi chế độ hiện đáp án cho phép.
- Đồng hồ và hạn nộp do **máy chủ** quyết định; chấm điểm ở máy chủ; khóa dòng `FOR UPDATE` để lưu đáp án và nộp bài không lệch khi chạy song song.
- Mỗi người dùng chỉ truy cập dữ liệu của mình (quyền kiểm tra ngay trong truy vấn CSDL, người khác nhận 404).
- Giới hạn số lần thử ở đăng nhập, đăng ký, đổi mật khẩu, nhập mã lớp/mã bài.
- Chống open redirect, chống công thức độc khi xuất Excel, chống bom nén khi nhập Excel/Word, nhận loại file theo nội dung, nhận diện ảnh theo nội dung thật, header bảo mật.

## Hạn chế đã biết

- Ảnh minh họa lưu ở thư mục `uploads/` trên máy: khi deploy lên nền tảng không ghi được file (như Vercel) cần đổi `src/lib/storage.ts` sang kho lưu trữ ngoài.
- Giới hạn số lần thử lưu trong bộ nhớ tiến trình: hiệu quả khi chạy một máy chủ, giảm hiệu quả khi chạy nhiều tiến trình (serverless).
- Đổi mật khẩu không đăng xuất các thiết bị khác (phiên là JWT, hết hạn sau tối đa 7 ngày).
- Chưa có: quên mật khẩu qua email, giao diện cho vai trò quản trị, chế độ chơi live nhiều người, chấm bài giấy.
- Header bảo mật chưa bật chính sách chặn script (`script-src`) vì cần nonce theo từng yêu cầu.
- `npm audit` báo cảnh báo mức cao ở gói `effect` thuộc công cụ dòng lệnh Prisma (không chạy trong website); chỉ sửa được bằng cách hạ Prisma xuống bản 6.
