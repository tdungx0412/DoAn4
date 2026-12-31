# Luyện thi THPT – Website luyện thi trắc nghiệm online

Đồ án 4: hệ thống để **giáo viên** tạo lớp, soạn câu hỏi, ra đề và giao bài; **học sinh** vào lớp bằng mã, làm bài có đồng hồ, nộp bài và xem kết quả. Lấy [Wayground (Quizizz)](https://wayground.com/) làm hình mẫu, giao diện tiếng Việt, đề thi theo cấu trúc THPT.

## Chức năng

| Vai trò | Làm được gì |
|---|---|
| **Giáo viên** | Tạo lớp (mã lớp, duyệt học sinh); soạn câu hỏi 3 dạng (chọn 1 đáp án, Đúng/Sai 4 ý, trả lời ngắn) có công thức toán và ảnh; nhập hàng loạt từ Excel, Word hoặc PDF (đề có sẵn đáp án, xem trước rồi mới lưu); ghép đề, chia điểm, xem trước; giao bài cho lớp hoặc bằng mã; xem bảng điểm, thống kê từng câu, bảng điểm cả lớp; xuất Excel |
| **Học sinh** | Vào lớp bằng mã; vào bài bằng mã hoặc link; làm bài có đồng hồ, tự lưu từng câu, tự nộp khi hết giờ; xem điểm, xem lại đáp án (theo chế độ giáo viên chọn), lịch sử làm bài |
| **Mọi người** | Đăng ký, đăng nhập, sửa họ tên, đổi mật khẩu, quên mật khẩu (liên kết đặt lại gửi qua email) |

Chấm điểm câu Đúng/Sai theo thang đề THPT: đúng 1 / 2 / 3 / 4 ý được 10% / 25% / 50% / 100% điểm câu.

## Công nghệ

Next.js 16 (App Router) · TypeScript · MySQL 8 + Prisma 7 · Tailwind CSS 4 · KaTeX · Zod 4 · Vitest · ExcelJS · unpdf.
Đăng nhập tự xây dựng: mật khẩu băm bcrypt, phiên là JWT trong cookie `httpOnly`.

## Cài đặt và chạy

Hướng dẫn cho máy Windows (lệnh dùng PowerShell). macOS/Linux làm tương tự, chỉ khác lệnh sao chép file.

### 1. Chuẩn bị phần mềm

| Phần mềm | Phiên bản | Kiểm tra |
|---|---|---|
| [Node.js](https://nodejs.org/) | **20.9 trở lên** (khuyên dùng bản LTS mới nhất) | `node -v` |
| [MySQL Community Server](https://dev.mysql.com/downloads/mysql/) | **8.x** (nhớ mật khẩu tài khoản `root` đặt khi cài) | `mysql --version` hoặc mở MySQL Workbench |
| [Git](https://git-scm.com/) | bất kỳ | `git --version` |

### 2. Tải mã nguồn

```powershell
git clone https://github.com/tdungx0412/DoAn4.git
cd DoAn4
```

Hoặc trên GitHub bấm **Code → Download ZIP**, giải nén rồi mở PowerShell trong thư mục vừa giải nén.

### 3. Tạo cơ sở dữ liệu

Mở MySQL Workbench (hoặc dòng lệnh `mysql -u root -p`) và chạy:

```sql
CREATE DATABASE luyenthi CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 4. Tạo file `.env`

```powershell
Copy-Item .env.example .env
```

Mở file `.env` vừa tạo và sửa hai dòng:

- `DATABASE_URL`: thay `MAT_KHAU_MYSQL_CUA_BAN` bằng mật khẩu `root` của MySQL. Nếu MySQL không chạy ở cổng 3306 hoặc dùng tài khoản khác thì sửa luôn phần đó:
  `mysql://TAI_KHOAN:MAT_KHAU@localhost:CONG/luyenthi?allowPublicKeyRetrieval=true`.
  Mật khẩu có ký tự đặc biệt (`@`, `#`, `:`, `/`...) phải mã hóa URL, ví dụ `@` viết thành `%40`.
- `SESSION_SECRET`: thay bằng một chuỗi ngẫu nhiên (ít nhất 16 ký tự, bản thật cần 32). Tạo bằng lệnh:

  ```powershell
  node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
  ```

File `.env` chứa mật khẩu nên **không bao giờ đưa lên Git** (đã được `.gitignore` bỏ qua).

#### (Không bắt buộc) Bật gửi email cho chức năng "Quên mật khẩu"

Không cấu hình thì website vẫn chạy bình thường; khi có người bấm "Quên mật khẩu", nội dung thư (kèm liên kết) chỉ được **in ra cửa sổ chạy `npm run dev`** để bạn thử. Muốn gửi thư thật bằng Gmail:

1. Đăng nhập Gmail dùng để gửi thư, vào <https://myaccount.google.com/security> và bật **Xác minh 2 bước**.
2. Vào <https://myaccount.google.com/apppasswords>, tạo một **Mật khẩu ứng dụng** (đặt tên bất kỳ). Google hiển thị 16 ký tự, chép lại (dán cả dấu cách cũng được). Đây **không phải** mật khẩu Gmail của bạn.
3. Mở `.env`, bỏ dấu `#` ở các dòng `SMTP_USER`, `SMTP_PASSWORD`, `APP_URL` và điền giá trị. `APP_URL` là địa chỉ web người dùng truy cập (demo trên máy: `http://localhost:3000`).
4. Chạy lại website, đăng ký một tài khoản bằng **email có thật**, rồi thử "Quên mật khẩu?" ở trang đăng nhập. Thư có thể nằm trong mục spam.

Gmail giới hạn khoảng 500 thư mỗi ngày, đủ cho demo. Email dữ liệu demo (`@demo.local`) không có hộp thư nên không nhận được thư.

### 5. Cài thư viện

```powershell
npm install
```

Lệnh này cũng tự sinh Prisma Client vào `src/generated/prisma` (thư mục này không có trong Git).

### 6. Tạo bảng và nạp môn học

```powershell
npx prisma migrate deploy
```

```powershell
npm run db:seed
```

### 7. Chạy website

```powershell
npm run dev
```

Mở http://localhost:3000, đăng ký tài khoản giáo viên hoặc học sinh để dùng thử. Muốn có sẵn dữ liệu để xem ngay, chạy thêm `npm run db:demo` (mục dưới).

### Lỗi thường gặp khi cài

| Hiện tượng | Cách xử lý |
|---|---|
| Lúc khởi động báo thiếu hoặc sai `DATABASE_URL` / `SESSION_SECRET` | Chưa tạo `.env` hoặc vẫn để giá trị mẫu: làm lại bước 4 rồi chạy lại. |
| `Access denied for user 'root'` | Sai mật khẩu MySQL trong `DATABASE_URL`. |
| `Unknown database 'luyenthi'` | Chưa làm bước 3. |
| `Can't reach database server` / `ECONNREFUSED` | MySQL chưa chạy: mở *Services* của Windows, khởi động dịch vụ `MySQL80`. |
| `pool failed to retrieve a connection` sau khi bật lại máy | Thiếu `?allowPublicKeyRetrieval=true` ở cuối `DATABASE_URL`. |
| Lỗi `Cannot find module '@/generated/prisma'` | Chạy `npx prisma generate`, sau đó khởi động lại `npm run dev`. |
| `npm install` in cảnh báo `allow-scripts` (npm 11 trở lên) | Bỏ qua được: website vẫn cài và chạy bình thường. |
| Cổng 3000 đang bận | `npm run dev -- -p 3001` rồi mở http://localhost:3001. |
| Đăng nhập xong vẫn bị đẩy về trang đăng nhập khi mở bằng địa chỉ IP trong mạng LAN (bản `npm start`) | Cookie đăng nhập có cờ `Secure`: chỉ dùng được qua `http://localhost` hoặc HTTPS. Khi demo trong mạng nội bộ, thêm dòng `COOKIE_SECURE=false` vào `.env`, rồi chạy lại `npm start` (không cần build lại). |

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

### Chạy bản thật trên máy (sau khi đã cài xong)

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
| `npm run test:integration` | Kiểm thử tích hợp trên CSDL thật (155 kiểm tra: chấm điểm, nhập đề Word, hết giờ, chạy song song, rò rỉ đáp án, quyền truy cập) |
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
- Giới hạn số lần thử ở đăng nhập, đăng ký, đổi mật khẩu, quên mật khẩu, nhập mã lớp/mã bài.
- Quên mật khẩu: mã đặt lại là 32 byte ngẫu nhiên, CSDL chỉ lưu bản băm, dùng một lần, hết hạn sau 30 phút; trả lời giống nhau cho mọi email (không lộ email nào đã đăng ký); đổi hoặc đặt lại mật khẩu thì các phiên đăng nhập ở máy khác bị vô hiệu.
- Chống open redirect, chống công thức độc khi xuất Excel, chống bom nén khi nhập Excel/Word, nhận loại file theo nội dung, nhận diện ảnh theo nội dung thật, header bảo mật.

## Hạn chế đã biết

- Ảnh minh họa lưu ở thư mục `uploads/` trên máy: khi deploy lên nền tảng không ghi được file (như Vercel) cần đổi `src/lib/storage.ts` sang kho lưu trữ ngoài.
- Giới hạn số lần thử lưu trong bộ nhớ tiến trình: hiệu quả khi chạy một máy chủ, giảm hiệu quả khi chạy nhiều tiến trình (serverless).
- Đăng ký chưa xác minh email: ai đó có thể đăng ký bằng email của người khác (thư đặt lại mật khẩu luôn đi tới đúng hộp thư của email đã đăng ký).
- Chưa có: giao diện cho vai trò quản trị, chế độ chơi live nhiều người, chấm bài giấy.
- Header bảo mật chưa bật chính sách chặn script (`script-src`) vì cần nonce theo từng yêu cầu.
- `npm audit` báo cảnh báo mức cao ở gói `effect` thuộc công cụ dòng lệnh Prisma (không chạy trong website); chỉ sửa được bằng cách hạ Prisma xuống bản 6.
