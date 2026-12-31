# CLAUDE.md – Website luyện thi trắc nghiệm THPT (Đồ án 4)

## Dự án
Website luyện thi trắc nghiệm online, lấy Wayground làm hình mẫu. Chuỗi chính: giáo viên tạo lớp (học sinh vào bằng mã lớp) và tạo đề → giao bài cho lớp hoặc bằng mã → học sinh làm bài → xem kết quả. Đề thi theo cấu trúc THPT: chọn 1 đáp án, Đúng/Sai 4 ý, trả lời ngắn. Giao diện tiếng Việt.

Tài liệu gốc (đọc trước khi làm chức năng liên quan):
- `docs/01-dac-ta-chuc-nang.md` – chức năng, ưu tiên MVP
- `docs/02-thiet-ke-csdl.md` – ERD, quy tắc, cách chấm điểm
- `docs/03-wireframe.md` – sơ đồ trang, bố cục

## Công nghệ
- Next.js 16 (App Router) + TypeScript. **Phiên bản này khác kiến thức cũ**: đọc `node_modules/next/dist/docs/` trước khi viết code (ví dụ `middleware` đã đổi thành `proxy.ts`). Xem thêm `AGENTS.md`.
- MySQL 8 + Prisma 7 (adapter `@prisma/adapter-mariadb`). Client sinh ra ở `src/generated/prisma` (không commit, tự sinh bằng `prisma generate`).
- Tailwind CSS 4, KaTeX cho công thức toán (sẽ thêm ở giai đoạn soạn câu hỏi).
- Đăng nhập tự làm: mật khẩu băm `bcryptjs`, phiên là JWT ký bằng `jose` lưu trong cookie httpOnly. Không dùng Auth.js.
- Kiểm tra dữ liệu: Zod 4. Test: Vitest.
- `cacheComponents` đang **tắt** trong `next.config.ts` để mọi trang đọc cookie hoạt động như bình thường.
- Deploy dự kiến: Vercel + MySQL online (PlanetScale/Aiven/Railway), quyết định ở giai đoạn 7.

## Cấu trúc chính
- `src/proxy.ts`: kiểm tra lạc quan theo cookie, chuyển hướng theo vai trò.
- `src/lib/jwt.ts`, `session.ts`: tạo và đọc phiên. `dal.ts`: `getCurrentUser`, `requireRole` (kiểm tra thật với CSDL).
- `src/app/actions/`: Server Actions. `src/lib/definitions.ts`: schema Zod.
- Gói JavaScript ở trình duyệt: component `"use client"` lấy nhãn/hằng số từ `question-labels.ts`, `assignment-labels.ts`, **không import file schema (kéo theo Zod)**; công thức chỉ để hiển thị thì dựng sẵn ở máy chủ (`renderMathToHtml` + `MathHtml`), `MathText` (kèm KaTeX) chỉ dùng khi cần xem trước lúc đang gõ.
- Lớp học: `src/lib/class-code.ts` (sinh mã), `class-rules.ts` (quy tắc vào lớp), `class-schemas.ts` (Zod), `classes.ts` (truy vấn), `src/app/actions/classes.ts` (thao tác). Mọi thao tác của giáo viên đưa `teacherId` vào `where` để không động vào lớp người khác.
- Câu hỏi: `src/lib/question-schemas.ts` (kiểm tra theo 3 dạng), `short-answer.ts` (so khớp đáp án số), `math-split.ts` + `components/math-text.tsx` (công thức KaTeX), `questions.ts` (truy vấn), `src/app/actions/questions.ts`. Câu đã nằm trong đề thì không sửa trực tiếp (đáp án có id riêng, sửa sẽ làm sai bài đã chấm).
- Ảnh: `src/app/api/uploads` (POST tải lên, **bắt buộc Content-Length** qua `checkUploadLength`; GET phục vụ), `src/lib/storage.ts` lưu vào thư mục `uploads/` (không commit). Nhận diện ảnh theo nội dung thật (`image-validate.ts`). **Giai đoạn 7:** Vercel không ghi được file, phải đổi `storage.ts` sang kho ngoài.
- Đề thi: `src/lib/exam-scoring.ts` (tổng điểm, chia đều, đổi chỗ), `exams.ts` (truy vấn), `src/app/actions/exams.ts`. Đề đã giao (có `Assignment`) thì **khóa** danh sách câu và điểm, câu hỏi nằm trong đề đã giao cũng khóa sửa; muốn đổi thì nhân bản. `components/question-view.tsx` hiển thị câu hỏi dùng chung (đáp án chỉ hiện khi dữ liệu truyền vào có `isCorrect`).
- Giao bài: `assignment-schemas.ts` (kiểm tra cấu hình), `assignment-status.ts` (trạng thái mở/đóng, `canStartNow` dùng ở Giai đoạn 4), `assignments.ts`, `src/app/actions/assignments.ts`. Quyền sở hữu bài giao kiểm tra qua `exam.ownerId` ngay trong truy vấn. Mã bài giao (`Assignment.code`) tách biệt với mã lớp (`Class.joinCode`).
- Làm bài: `grading.ts` (chấm điểm, có test kỹ), `answer-validate.ts` (kiểm tra đáp án gửi lên), `attempt-rules.ts` (hạn nộp, quyết định bắt đầu), `shuffle.ts`, `attempt-view.ts` (**danh sách trắng** các trường gửi cho học sinh, không có đáp án), `attempts.ts` (lõi máy chủ: `startAttempt`, `saveAnswer`, `finalizeAttempt`...), `src/app/actions/attempts.ts`. Chốt bài và lưu đáp án khóa dòng `Attempt` bằng `SELECT ... FOR UPDATE` để không lệch khi chạy song song; hai giao dịch này dùng `TX_OPTIONS` (chờ kết nối tối đa 15 giây) và `finalizeAttempt` ghi Answer **gộp** (createMany + updateMany theo nhóm điểm), không upsert từng câu: kiểm thử tải cho thấy cách cũ làm 60/100 bài nộp cùng lúc bị lỗi P2028. Trang làm bài dùng `MathHtml` với `contentHtml` dựng sẵn ở máy chủ (`math-html.ts`), **không import KaTeX ở trang học sinh**. Không có tác vụ nền: lượt quá hạn được chốt "lười" ở lần truy cập kế tiếp. **Server Action gọi từ mã trình duyệt (nộp bài, lưu đáp án) phải trả về kết quả, không dùng `redirect()`**: redirect làm lời gọi bị coi là lỗi và gây vòng thử lại vô hạn.
- Đăng nhập quay lại link cũ: `src/lib/safe-redirect.ts` (`safeNextPath` chỉ nhận đường dẫn nội bộ, chống open redirect; máy chủ kiểm tra lại ở `actions/auth.ts`). Trang bài của học sinh trong lớp: `student/classes/[id]`, trạng thái từng bài ở `student-assignment.ts`. Rời tab chỉ ghi nhận vào `Attempt.tabLeaveCount`.
- Kết quả: `answer-visibility.ts` (cổng DUY NHẤT quyết định học sinh có được thấy đáp án đúng; chế độ ẩn thì **không đọc** đáp án khỏi CSDL; AFTER_SUBMIT chỉ hiện khi đã hết lượt hoặc bài đóng hẳn; AFTER_CLOSE **không** tính tạm đóng), `review.ts` + `results.ts` (xem lại bài, lịch sử), `stats.ts` (điểm đại diện = cao nhất, tổng hợp, phân bố, thống kê câu, bảng điểm lớp, xếp tên kiểu Việt Nam), `gradebook.ts` (truy vấn cho giáo viên, chốt lượt quá hạn khi xem), `spreadsheet.ts` + `gradebook-xlsx.ts` (xuất Excel). **Mọi chữ người dùng nhập đưa vào Excel phải qua `safeCell()`** (chống công thức độc: tên học sinh tự đặt được). `exceljs` bị ép dùng `uuid` bản vá qua `overrides` trong `package.json`.
- An toàn: `rate-limit.ts` (**dùng `consume` (kiểm tra và ghi nhận cùng lúc) rồi `release` khi thành công**, không `check` rồi đợi xử lý xong mới `record`: yêu cầu song song sẽ cùng lọt qua; giới hạn số lần thử đăng nhập theo email và IP, đăng ký theo IP, dò mã lớp/mã bài theo người dùng; **lưu trong bộ nhớ tiến trình**, trên Vercel chỉ giảm bớt chứ không chặn tuyệt đối, Giai đoạn 7 cân nhắc chuyển sang CSDL). Header bảo mật ở `next.config.ts` (chưa bật `script-src` vì cần nonce). Trang lỗi `error.tsx`/`global-error.tsx`: **Next 16 dùng `retry`, không phải `reset`**; không bao giờ hiện `error.message` cho người dùng.
- Trang chủ: `dashboard.ts` (số liệu cho `/teacher` và `/student`). Giao diện: `nav-links.tsx` (đánh dấu trang hiện tại), mọi trang có `id="main"` cho liên kết bỏ qua điều hướng; rà soát điện thoại 375px bằng cách dựng HTML vào iframe `srcdoc` (iframe thường bị chặn bởi `X-Frame-Options`).
- Kho đề luyện tập: đề công khai = `Assignment.isPublic` + `classId = null` (học sinh nào cũng làm được, tối đa 20 lượt). `answer-visibility.ts` có nhánh riêng: AFTER_SUBMIT + `isPublic` hiện đáp án ngay sau mỗi lần nộp (bài giao thường giữ quy tắc cũ). Nội dung ở `src/lib/practice-data/` (9 môn × 2 chủ đề × 40 câu, test `practice-data.test.ts` kiểm từng câu bằng `parseQuestionForm` và KaTeX), truy vấn `practice-catalog.ts` (hàm thuần) + `practice.ts`, trang `student/practice`. Nạp bằng `prisma/practice-seed.ts` (chủ sở hữu `kho.de@demo.local`). Thêm môn thì sửa cả `SUBJECT_ORDER` trong `practice-catalog.ts`.
- Bảng xếp hạng: `leaderboard.ts` (hàm thuần: lượt đại diện = điểm cao nhất, hòa thì làm nhanh nhất rồi nộp sớm nhất; **đề luyện tập công khai chỉ tính lần làm đầu** (`mode "first"`) vì đề này hiện đáp án sau mỗi lần nộp; top 10 + hạng của mình), `leaderboard-queries.ts` (**học sinh chỉ thấy khi `Assignment.showLeaderboard` bật VÀ đã có lượt SUBMITTED; không thỏa thì không đọc điểm người khác**; không trả email), `components/leaderboard-card.tsx`, action `setLeaderboardVisible`.
- Luyện từng câu (đề luyện tập): bảng `PracticeAnswer` (mỗi câu một dòng, khóa duy nhất học sinh–bài–câu, **trả lời một lần là chốt**, trùng khóa thì trả kết quả đã lưu), `learn-rules.ts` (hàm thuần: quyền vào, tiến độ, chấm dùng lại `gradeQuestion`), `learn.ts` (lõi máy chủ nhận `studentId`; **chỉ mở khi đã có lượt SUBMITTED và `canRevealAnswers` của `answer-visibility.ts` cho phép**; đáp án/lời giải chỉ có ở câu đã trả lời, câu chưa làm qua `buildQuestionViews`), `actions/learn.ts` (trả kết quả, không redirect), trang `student/practice/[assignmentId]/learn` + `components/practice-learner.tsx`. Không đụng `Attempt`/`Answer`. **Sau khi thêm bảng mới, khởi động lại `npm run dev`** (client Prisma được giữ trong `globalThis`).
- Nhập câu hỏi từ Excel: `question-import.ts` (đọc và kiểm tra từng dòng, dùng lại `parseQuestionForm`; **tất cả hoặc không**: có dòng sai thì không lưu câu nào; báo trùng trong file và trùng với ngân hàng nên tải lại cùng file không tạo câu lặp), `question-import-xlsx.ts` (đọc sheet, file mẫu), `zip-safety.ts` (đọc kích thước giải nén khai báo ở cuối file zip để chặn "bom nén" TRƯỚC khi giải nén), `actions/question-import.ts`. File mẫu có test bảo đảm luôn hợp lệ.
- Nhập câu hỏi từ Word/PDF (đề tự gõ, chỉ câu chọn 1 đáp án): `src/lib/doc-import/`. `detect.ts` (loại file theo **nội dung**, zip qua `isSafeZip`), `docx-xml.ts` + `docx-reader.ts` (đoạn + định dạng: tô màu, nền, gạch chân, màu chữ, in đậm; công thức Word/hình chỉ gắn cờ), `pdf-reader.ts` (`unpdf`, gom mảnh chữ theo dòng, tối đa 60 trang, PDF scan không có chữ thì báo), `recognize.ts` + `answer-key.ts` (hàm thuần: "Câu N", phương án A–D đúng thứ tự, tách nhiều phương án một dòng, sửa "Aa."/chữ cái cuối dòng; đáp án từ dòng "Đáp án: X", bảng đáp án cuối đề, định dạng riêng một phương án; **không đoán**: không có hoặc mâu thuẫn thì gắn cờ đỏ để giáo viên chọn), `to-rows.ts` (đổi sang dòng Excel mẫu, `$` thành `\$`), `import-service.ts` (xem trước không lưu; xác nhận chạy lại `parseImportRows` và lưu một giao dịch, tạo đề kèm nếu chọn). **Khóa trùng của Word/PDF gồm nội dung VÀ 4 phương án** (`docDuplicateKey`): đề tự gõ hay có câu cùng lời dẫn khác phương án; câu trùng ngân hàng được **dùng lại** (cả trong đề tạo kèm). Action: `readQuestionFileAction` (một ô chọn file cho cả Excel/Word/PDF; Excel ≤ 1 MB nhập thẳng như cũ, Word/PDF ≤ 4 MB) và `confirmDocImportAction` (trả kết quả, không redirect). `next.config.ts` đặt `serverActions.bodySizeLimit` 5mb. Giao diện xem trước `components/doc-import-preview.tsx` (chỉ đổi đáp án và bỏ chọn, không sửa chữ). File mẫu nghiệm thu `__fixtures__/150cauhoiTN.docx` (test khớp đủ 150 đáp án). Tài khoản: `actions/account.ts` (sửa tên, đổi mật khẩu có giới hạn số lần nhập sai).
- Khởi động: `src/instrumentation.ts` + `env-check.ts` (bản thật dừng ngay nếu `.env` sai/khóa yếu), `/api/health` (giới hạn 3 giây, không lộ chi tiết). **Cookie đăng nhập có cờ `Secure` ở bản thật**: chỉ dùng được qua `http://localhost` hoặc HTTPS; demo qua địa chỉ LAN bằng http thì đặt `COOKIE_SECURE=false` trong `.env` (`cookieSecure` ở `env-check.ts`). Chuẩn bị bảo vệ: `docs/05-chuan-bi-bao-ve.md`.
- Giờ: `src/lib/datetime.ts`, mọi giờ nhập và hiển thị là giờ Việt Nam (UTC+7).
- `prisma/schema.prisma`: theo `docs/02-thiet-ke-csdl.md`. `prisma/seed.ts`: nạp danh sách môn học.

## Lệnh thường dùng
- Chạy dev: `npm run dev`
- Test: `npm test`; kiểm thử tải: `npm run test:load` (100 học sinh, dữ liệu `@load.local`, `-- 300 --keep` để giữ lại xem EXPLAIN, `-- --clear` để xóa)
- Kiểm tra: `npm run lint` và `npm run typecheck`
- Build: `npm run build`
- Tạo/cập nhật bảng: `npm run db:migrate`
- Nạp dữ liệu môn học: `npm run db:seed`
- Chạy script thử có import `src/lib/*` (có `server-only`): `npx tsx --conditions=react-server prisma/_ten.ts`. Khi dọn dữ liệu thử **chỉ xóa theo điều kiện** (ví dụ email đuôi `@t.local`), không bao giờ `deleteMany({})` không lọc và không xóa bảng môn học.
- Dữ liệu demo bảo vệ: `npm run db:demo` (giáo viên `gv.hoa@demo.local`, học sinh `hs01..hs12@demo.local`, mật khẩu `Demo@12345`, mã lớp `MATH22`) và `npm run db:demo:clear`. Chỉ đụng tới email đuôi `@demo.local`, từ chối chạy khi `NODE_ENV=production`. `db:demo` nạp luôn kho đề luyện tập; nạp/xóa riêng kho đề: `npm run db:practice` / `npm run db:practice:clear` (chỉ đụng `kho.de@demo.local`). **Cả bốn lệnh dừng lại (không xóa gì) nếu học sinh thật (không phải `@demo.local`) đã làm/luyện bài của tài khoản demo** (`guardRealStudentData` trong `practice-seed.ts`, `guardRealStudents` trong `demo.ts`); thêm `-- --force` để vẫn chạy và chấp nhận mất dữ liệu đó.
- Cần file `.env` (sao chép từ `.env.example`): `DATABASE_URL`, `SESSION_SECRET`.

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
