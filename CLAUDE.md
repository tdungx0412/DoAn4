# CLAUDE.md – Website luyện thi trắc nghiệm THPT (Đồ án 4)

## Dự án
Website luyện thi trắc nghiệm online, lấy Wayground làm hình mẫu. Chuỗi chính: giáo viên tạo lớp (học sinh vào bằng mã lớp) và tạo đề → giao bài cho lớp hoặc bằng mã → học sinh làm bài → xem kết quả. Đề thi theo cấu trúc THPT: chọn 1 đáp án, Đúng/Sai 4 ý, trả lời ngắn. Giao diện tiếng Việt.

Tài liệu gốc (đọc trước khi làm chức năng liên quan):
- `docs/01-dac-ta-chuc-nang.md` – chức năng, ưu tiên MVP
- `docs/02-thiet-ke-csdl.md` – ERD, quy tắc, cách chấm điểm
- `docs/03-wireframe.md` – sơ đồ trang, bố cục

## Công nghệ (dự kiến, xác nhận ở Giai đoạn 1)
- Next.js (App Router) + TypeScript
- PostgreSQL + Prisma
- Tailwind CSS, KaTeX cho công thức toán
- Đăng nhập: Auth.js (credentials) + bcrypt
- Kiểm tra dữ liệu: Zod
- Test: Vitest cho logic; Playwright cho luồng chính (nếu còn thời gian)
- Deploy: Vercel + PostgreSQL trên Neon hoặc Supabase

## Lệnh thường dùng (cập nhật sau khi khởi tạo project)
- Chạy dev: `npm run dev`
- Test: `npm test`
- Kiểm tra kiểu và lint: `npm run lint` và `npx tsc --noEmit`
- Migrate CSDL: `npx prisma migrate dev`
- Seed dữ liệu mẫu: `npx prisma db seed`

## Quy ước
- Tên biến, hàm, file bằng tiếng Anh; chữ hiển thị cho người dùng bằng tiếng Việt.
- Mỗi chức năng một nhánh Git nhỏ (`feat/…`), commit rõ nghĩa, commit sau khi chạy được.
- Logic chấm điểm, kiểm tra thời gian, phân quyền nằm ở máy chủ (Server Actions hoặc Route Handlers), không tin dữ liệu từ trình duyệt.
- Dữ liệu vào luôn qua Zod trước khi xử lý.
- Chức năng chấm điểm phải có test (xem mục "Cách chấm điểm" trong tài liệu CSDL).

## Quy tắc bảo mật (không được vi phạm)
- Không trả `isCorrect` hoặc `correctText` về trình duyệt khi bài còn đang làm (`IN_PROGRESS`).
- Mật khẩu chỉ lưu bản băm bcrypt.
- Không commit file `.env`; chỉ commit `.env.example`.
- Kiểm tra vai trò ở mỗi API: giáo viên chỉ thấy dữ liệu của mình, học sinh chỉ thấy bài làm của mình.

## Cách làm việc với Claude
- Việc lớn: lập kế hoạch trước, được duyệt rồi mới viết code.
- Mỗi lần một chức năng nhỏ theo mã chức năng trong tài liệu (ví dụ F10).
- Sau khi sửa: chạy lint, kiểm tra kiểu và test trước khi báo xong.
- Giải thích ngắn gọn bằng tiếng Việt những chỗ khó để sinh viên hiểu và bảo vệ được đồ án.
