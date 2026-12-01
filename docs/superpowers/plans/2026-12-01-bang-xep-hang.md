# Bảng xếp hạng – Kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Học sinh đã nộp bài thấy top 10 và hạng của mình; giáo viên bật/tắt bảng xếp hạng cho từng bài giao.

**Architecture:** Hàm thuần `buildLeaderboard` (xếp hạng, có test) + truy vấn máy chủ `getLeaderboardForStudent` / `getLeaderboardForTeacher` (kiểm quyền trước khi đọc điểm người khác). Cột mới `Assignment.showLeaderboard`. Hiển thị bằng một component dùng chung ở trang kết quả của học sinh và trang kết quả bài giao của giáo viên.

**Tech Stack:** Next.js 16 App Router, Prisma 7 + MySQL, Vitest, Tailwind 4.

**Spec:** `docs/superpowers/specs/2026-12-01-bang-xep-hang-design.md`

## Global Constraints

- Học sinh chỉ thấy bảng khi `showLeaderboard === true` **và** có ít nhất một lượt `SUBMITTED` trong bài giao đó; không thỏa thì **không truy vấn** điểm người khác.
- Dữ liệu học sinh khác chỉ gồm `name`, `score`, thời gian làm; không bao giờ `email`.
- Top tối đa **10** dòng. Xếp: điểm giảm dần → thời gian làm tăng dần → giờ nộp tăng dần → `compareVietnameseNames`.
- Lượt đại diện: điểm cao nhất; hòa thì làm nhanh nhất; hòa tiếp thì nộp sớm nhất.
- Migration dùng đúng hoa thường tên bảng (`Assignment`) — `src/lib/migrations.test.ts` kiểm.
- Chữ hiển thị tiếng Việt; tên biến/hàm tiếng Anh. Sau mỗi task: `npm run lint`, `npm run typecheck`, `npm test` sạch.

## Review Focus

1. Học sinh chỉ có lượt `IN_PROGRESS` (chưa nộp) mở `/student/attempt/[id]/result` → không thấy bảng (trang này vốn trả null khi chưa nộp; vẫn kiểm trong integration). Test ở Task 2.
2. Học sinh A mở trang kết quả lượt của học sinh B → 404 như hiện tại, không lộ bảng. Test ở Task 2 (integration).
3. Bài có đúng 1 người nộp → bảng 1 dòng, "Bạn hạng 1/1". Test ở Task 1.
4. Lượt `SUBMITTED` có `score = null` (dữ liệu lỗi) → bỏ qua, không làm vỡ sắp xếp. Test ở Task 1.
5. Giáo viên tắt rồi bật lại → học sinh thấy lại ngay (không cache). Kiểm tay ở Task 4.

---

### Task 1: Hàm thuần xếp hạng

**Files:**
- Create: `src/lib/leaderboard.ts`
- Test: `src/lib/leaderboard.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type LeaderboardAttempt = { studentId: string; name: string; email: string; score: number | null; status: "IN_PROGRESS" | "SUBMITTED"; startedAt: Date; submittedAt: Date | null };
  export type LeaderboardEntry = { rank: number; studentId: string; name: string; score: number; durationSec: number; isMe: boolean };
  export type Leaderboard = { top: LeaderboardEntry[]; me: LeaderboardEntry | null; total: number };
  export const LEADERBOARD_SIZE = 10;
  export function buildLeaderboard(attempts: readonly LeaderboardAttempt[], meId: string | null, size?: number): Leaderboard;
  ```
  `email` chỉ dùng cho `compareVietnameseNames` (hàm hiện có yêu cầu `{ name, email }`); **không** có trong `LeaderboardEntry`.

- [ ] **Step 1: Viết test thất bại** (`describe("buildLeaderboard")`), dùng helper tạo lượt với `startedAt`/`submittedAt` cố định:
  - "lấy lượt điểm cao nhất làm đại diện": hs có lượt 6 và 8 → 1 dòng score 8.
  - "cùng điểm cao nhất thì lấy lượt làm nhanh nhất": hai lượt 8 điểm, 20 phút và 10 phút → `durationSec === 600`.
  - "xếp điểm giảm dần, hòa điểm thì làm nhanh hơn đứng trên, hòa nữa thì nộp sớm hơn": 3 hs → thứ tự `rank` 1,2,3 đúng.
  - "bỏ lượt chưa nộp và lượt không có điểm": hs chỉ có `IN_PROGRESS`, hs có `SUBMITTED` + `score null` → không có trong bảng, `total` không tính.
  - "top tối đa 10, me ở ngoài top": 14 hs, `meId` là hs hạng 14 → `top.length === 10`, `me.rank === 14`, `total === 14`, không entry nào trong `top` có `isMe`.
  - "me nằm trong top thì isMe = true": `me.rank === 3` và `top[2].isMe === true`.
  - "chưa có lượt nộp hoặc meId null thì me = null".
  - "bài chỉ 1 người nộp": `top.length === 1`, `me.rank === 1`, `total === 1`.
  - "không trả email": `Object.keys(top[0])` không chứa `"email"`.
- [ ] **Step 2:** `npx vitest run src/lib/leaderboard.test.ts` → FAIL (chưa có module).
- [ ] **Step 3:** Implement. Gom theo `studentId`, chọn lượt đại diện theo Global Constraints, sắp xếp, đánh `rank` liên tiếp từ 1, cắt `top` theo `size` (mặc định `LEADERBOARD_SIZE`). `durationSec = round((submittedAt − startedAt)/1000)`, không âm.
- [ ] **Step 4:** `npx vitest run src/lib/leaderboard.test.ts` → PASS; `npm test`, lint, typecheck sạch.
- [ ] **Step 5:** Commit `feat: ham xep hang cho bai giao`.

### Task 2: Cột `showLeaderboard`, truy vấn có kiểm quyền, kiểm thử tích hợp

**Files:**
- Modify: `prisma/schema.prisma` (model `Assignment`), migration mới
- Create: `src/lib/leaderboard-queries.ts` (`server-only`)
- Modify: `scripts/integration.ts` (thêm mục "== 11. Bảng xếp hạng")

**Interfaces:**
- Consumes: `buildLeaderboard`, `Leaderboard` (Task 1).
- Produces:
  ```ts
  export async function getLeaderboardForStudent(studentId: string, assignmentId: string): Promise<Leaderboard | null>;
  export async function getLeaderboardForTeacher(ownerId: string, assignmentId: string): Promise<{ visible: boolean; board: Leaderboard } | null>;
  ```
  `getLeaderboardForStudent` trả `null` khi bài không tồn tại, `showLeaderboard` false, hoặc học sinh chưa có lượt `SUBMITTED`. `getLeaderboardForTeacher` lọc `exam: { ownerId }` trong `where`, trả `null` nếu không phải bài của giáo viên.

- [ ] **Step 1:** Thêm `showLeaderboard Boolean @default(true)` (comment tiếng Việt) vào `Assignment`; `npx prisma migrate dev --name leaderboard`. Kiểm `npx vitest run src/lib/migrations.test.ts` → PASS (tên bảng đúng hoa thường; nếu Prisma sinh chữ thường thì sửa tay trước khi commit).
- [ ] **Step 2:** Viết mục integration "== 11. Bảng xếp hạng" (dùng dữ liệu `@itest.local` sẵn có của script): 
  - học sinh chưa nộp (chỉ có lượt đang làm) → `getLeaderboardForStudent` là `null`;
  - học sinh đã nộp → có bảng, `me` khớp;
  - `update showLeaderboard=false` → `null`;
  - giáo viên khác gọi `getLeaderboardForTeacher` → `null`.
- [ ] **Step 3:** `npm run test:integration` → các kiểm tra mục 11 HỎNG (chưa có hàm).
- [ ] **Step 4:** Implement hai hàm. Truy vấn `assignment` (select `showLeaderboard`) → kiểm điều kiện → `attempt.findMany({ where: { assignmentId, status: "SUBMITTED" }, select: { studentId, score, status, startedAt, submittedAt, student: { select: { name, email } } } })` → `buildLeaderboard`.
- [ ] **Step 5:** `npm run test:integration` → toàn bộ đạt; `npm test`, lint, typecheck sạch.
- [ ] **Step 6:** Commit `feat: cot showLeaderboard va truy van bang xep hang co kiem quyen`.

### Task 3: Bật/tắt trong form giao bài và trên trang chi tiết bài giao

**Files:**
- Modify: `src/lib/assignment-schemas.ts` (kiểu `AssignmentInput` thêm `showLeaderboard: boolean`, đọc `fd.get("showLeaderboard") === "on"`), `src/components/assignment-form.tsx` (ô tích, mặc định tích), `src/app/actions/assignments.ts` (`createAssignment` ghi `showLeaderboard`; action mới), `src/app/teacher/assignments/[id]/page.tsx` (khối bật/tắt)
- Test: `src/lib/assignment-schemas.test.ts`

**Interfaces:**
- Produces: `export async function setLeaderboardVisible(assignmentId: string, visible: boolean): Promise<void>` — cùng khuôn `setAssignmentActive` (`requireRole("TEACHER")`, `updateMany` với `exam: { ownerId: user.id }`, `revalidatePath` trang chi tiết và trang kết quả).

- [ ] **Step 1: Test thất bại** trong `describe("parseAssignmentForm")`:
  - "ô bảng xếp hạng được tích thì showLeaderboard = true": `form({ ...valid, showLeaderboard: "on" })` → `r.data.showLeaderboard === true`.
  - "bỏ tích thì showLeaderboard = false": `valid` không có khóa → `false`.
- [ ] **Step 2:** `npx vitest run src/lib/assignment-schemas.test.ts` → FAIL.
- [ ] **Step 3:** Implement schema + form (nhãn "Hiện bảng xếp hạng cho học sinh (top 10 và hạng của mỗi bạn)", `defaultChecked`) + `createAssignment` + `setLeaderboardVisible`. Trang chi tiết: khối "Bảng xếp hạng" với câu trạng thái ("Đang hiện cho học sinh đã nộp bài." / "Đang ẩn với học sinh.") và nút `btnSecondary` "Ẩn bảng xếp hạng" / "Hiện bảng xếp hạng" (form `action={setLeaderboardVisible.bind(null, a.id, !a.showLeaderboard)}`); thêm `showLeaderboard` vào truy vấn trang.
- [ ] **Step 4:** Test PASS; lint, typecheck sạch.
- [ ] **Step 5:** Commit `feat: giao vien bat tat bang xep hang`.

### Task 4: Hiển thị bảng xếp hạng cho học sinh và giáo viên

**Files:**
- Create: `src/components/leaderboard-card.tsx` (server component, không `"use client"`)
- Modify: `src/app/student/attempt/[id]/result/page.tsx`, `src/app/teacher/assignments/[id]/results/page.tsx`

**Interfaces:**
- Consumes: `getLeaderboardForStudent`, `getLeaderboardForTeacher` (Task 2), `Leaderboard` (Task 1), `formatPoints` (`src/lib/format.ts`), `card` (`src/components/ui.ts`).
- Produces: `export function LeaderboardCard({ board, title, note }: { board: Leaderboard; title: string; note?: string })`.

- [ ] **Step 1:** `LeaderboardCard`: tiêu đề + "N bạn đã nộp"; bảng `<ol>` hoặc `<table>` các cột Hạng · Tên · Điểm (`formatPoints`) · Thời gian (phút, làm tròn lên, tối thiểu 1); dòng `isMe` tô nền `bg-blue-50` và `aria-current="true"`; nếu `board.me` có và `me.rank > top.length` thì thêm dòng cuối "Bạn hạng {rank}/{total} · {điểm} điểm"; nếu `me` nằm trong top thì vẫn hiện dòng tóm tắt "Bạn hạng {rank}/{total}". Không có dòng nào → không render gì (trả `null`).
- [ ] **Step 2:** Trang kết quả học sinh: gọi `getLeaderboardForStudent(user.id, result.assignmentId)`; có thì render `LeaderboardCard` (tiêu đề "Bảng xếp hạng") ngay dưới khối điểm.
- [ ] **Step 3:** Trang kết quả giáo viên: gọi `getLeaderboardForTeacher(user.id, id)`; render `LeaderboardCard` (tiêu đề "Bảng xếp hạng", `note` = "Học sinh đã nộp bài thấy top 10 và hạng của mình." hoặc "Đang ẩn với học sinh." theo `visible`) giữa "Phân bố điểm" và "Bảng điểm".
- [ ] **Step 4:** Kiểm tay (`npm run db:demo` trước): hs01 nộp một đề luyện tập → thấy bảng và dòng của mình; hs10 chưa làm mở `/join` bài đó → không thấy bảng; giáo viên (`gv.hoa`) bấm "Ẩn bảng xếp hạng" ở một bài → hs01 tải lại trang kết quả không còn bảng; bật lại → thấy lại; 375px không tràn ngang.
- [ ] **Step 5:** lint, typecheck, test, `npm run build` sạch. Commit `feat: hien bang xep hang o trang ket qua`.

### Task 5: Dữ liệu demo và tài liệu

**Files:**
- Modify: `prisma/demo.ts`, `CLAUDE.md`, `docs/04-trang-thai-va-kich-ban-demo.md`, `docs/05-chuan-bi-bao-ve.md`

- [ ] **Step 1:** `demo.ts`: sau khi `seedPractice`, cho `hs01..hs06` làm và nộp đề luyện tập Toán "Ứng dụng đạo hàm…" bằng `takeExam` sẵn có (điểm khác nhau theo hàm `rnd`), và đặt `showLeaderboard: false` cho bài THUK33; thêm 1 dòng log "Bảng xếp hạng: …".
- [ ] **Step 2:** `npm run db:demo` chạy hai lần liên tiếp không lỗi; đăng nhập hs01 thấy bảng 6 người ở đề đó.
- [ ] **Step 3:** Tài liệu: `CLAUDE.md` thêm dòng cấu trúc (`leaderboard.ts`, `leaderboard-queries.ts`, quy tắc quyền xem); `docs/04` đổi dòng "Phần mở rộng" (kho đề luyện tập và bảng xếp hạng đã làm); `docs/05` thêm bước demo bật/tắt bảng xếp hạng và câu trả lời về quyền riêng tư (top 10, chỉ người đã nộp, giáo viên tắt được).
- [ ] **Step 4:** lint, typecheck, test, build sạch. Commit `docs: bang xep hang trong du lieu demo va tai lieu`.
