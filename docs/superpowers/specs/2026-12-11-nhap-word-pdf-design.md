# Thiết kế: Nhập câu hỏi từ file Word và PDF

Ngày: 2026-12-11 · Nhánh: `feat/nhap-word-pdf` · Liên quan F13 (nhập câu hỏi từ Excel).

## 1. Mục đích

Giáo viên đã có sẵn file đề **Word (.docx) hoặc PDF kèm đáp án** trên máy, soạn theo thói quen riêng (không theo mẫu
của web). Đưa file vào trang **Nhập câu hỏi**, hệ thống đọc nội dung, nhận ra từng câu trắc nghiệm và đáp án, cho
giáo viên **xem lại và sửa đáp án chưa rõ**, rồi lưu vào ngân hàng câu hỏi, tùy chọn **tạo luôn đề thi** để giao bài.

File mẫu thật từ người dùng: `150cauhoiTN.docx` (150 câu, môn Chủ nghĩa xã hội khoa học), là chuẩn nghiệm thu chính.

## 2. Mục tiêu / không làm / tránh

**Mục tiêu**
- Nhận `.docx` và `.pdf` (bên cạnh `.xlsx` đang có) trên cùng trang nhập.
- Nhận ra câu **chọn 1 đáp án (A–D)** trong đề tự gõ: "Câu N", phương án A–D, dòng bị ngắt, chữ cái thừa.
- Nhận ra đáp án đúng theo các cách phổ biến (mục 4.3).
- Bước **xem trước**: liệt kê câu đọc được, đánh dấu câu có vấn đề, cho chọn lại đáp án, bỏ chọn câu không muốn nhập.
- Lưu "tất cả hoặc không" như Excel; tùy chọn tạo đề thi từ các câu vừa nhập (điểm chia đều thành 10).
- File mẫu 150 câu: đọc được **đủ 150 câu, đúng đáp án tô vàng của cả 150 câu**, không phải sửa tay.

**Không làm (phiên bản này)**
- Câu **Đúng/Sai 4 ý** và **trả lời ngắn** từ Word/PDF (vẫn nhập được bằng Excel). Gặp các câu này thì đánh dấu
  "chưa hỗ trợ dạng này, hãy nhập bằng Excel" và không cho nhập câu đó.
- Chuyển **công thức Word (Equation/MathType)** sang `$...$`; **hình ảnh** trong câu; **PDF scan** (ảnh, cần OCR); file `.doc` cũ.
- AI đọc đề (người dùng đã chọn không dùng AI).
- Thêm môn học mới (xem mục 6).

**Tránh (làm thì coi như hỏng)**
- Lưu câu **sai đáp án mà giáo viên không được cảnh báo**. Không chắc đáp án thì phải đánh dấu, không đoán.
- Lưu một phần rồi lỗi giữa chừng (phải giữ "tất cả hoặc không").
- Tin dữ liệu trình duyệt gửi lên ở bước xác nhận (phải kiểm tra lại toàn bộ ở máy chủ).
- File độc làm sập/treo máy chủ: bom nén `.docx`, PDF quá nhiều trang, PDF chứa mã chạy được.

## 3. Ràng buộc từ hệ thống hiện có

- Luồng Excel: `readQuestionSheet` biến file thành **mảng dòng ô** (dòng đầu là tiêu đề mẫu `TEMPLATE_HEADER`), rồi
  `parseImportRows(rows, subjectId)` kiểm tra từng câu (dùng lại `parseQuestionForm`), action `importQuestions` báo
  trùng với ngân hàng và lưu trong một giao dịch. Giới hạn `MAX_IMPORT_ROWS = 500`.
- `isSafeZip` (`zip-safety.ts`) chặn bom nén trước khi giải nén: dùng được cho `.docx` (cũng là file zip).
- `distributeEvenly(count, 10)` (`exam-scoring.ts`) để chia điểm đề.
- Server Action gọi từ mã trình duyệt phải **trả về kết quả, không `redirect()`**.
- Câu hỏi hiển thị qua KaTeX: dấu `$` trong chữ thường của đề (ví dụ "$5") sẽ bị hiểu là công thức; cần thoát hoặc cảnh báo.

## 4. Thiết kế

### 4.1 Luồng hai bước

1. **Đọc** (`readQuestionDocument`): giáo viên chọn môn + file. Máy chủ nhận diện loại file **theo nội dung thật**
   (chữ ký zip `PK..` + có `word/document.xml` → Word; `%PDF-` → PDF; zip có `xl/` → Excel giữ luồng cũ), không tin đuôi file.
   Trả về danh sách câu đọc được (`ParsedDocQuestion[]`) + cảnh báo chung. Không lưu gì.
2. **Xem trước** (trên trình duyệt): bảng các câu; giáo viên sửa đáp án ở câu bị đánh dấu, bỏ tích câu không nhập,
   chọn có/không "Tạo luôn đề thi" (tên đề mặc định = tên file bỏ đuôi, sửa được).
3. **Xác nhận** (`confirmDocumentImport`): trình duyệt gửi lại các câu đã chọn dưới dạng **các dòng theo `TEMPLATE_HEADER`**
   (Dạng = CHON1, Nội dung, Mức độ, Chuyên đề, A–D, Đáp án đúng, Giải thích). Máy chủ chạy lại **đúng đường ống Excel**:
   `parseImportRows` → kiểm trùng ngân hàng → lưu trong giao dịch; nếu chọn tạo đề thì tạo `Exam` (+ `ExamQuestion`
   theo thứ tự, điểm `distributeEvenly`) **trong cùng giao dịch**. Mọi lỗi trả về theo số thứ tự câu trong file.
   **Câu trùng ngân hàng** (cùng môn, dạng, nội dung, chưa xóa): không tạo lại. Nếu chọn "Tạo luôn đề thi" thì đề **dùng luôn
   câu đã có** đó ở đúng vị trí, nên đề vẫn đủ số câu của file và điểm chia đều trên tổng số câu. Vì vậy bước xác nhận
   KHÔNG dùng nguyên `importQuestions` (vốn coi trùng là lỗi) mà dùng lại các phần của nó: `parseImportRows` + `duplicateKey`.
   Thông báo kết quả: "Đã nhập X câu mới, dùng lại Y câu đã có; đã tạo đề Z (N câu)".

Excel vẫn đi thẳng một bước như hiện nay (không đổi hành vi).

### 4.2 Đọc tài liệu thành các đoạn có định dạng

- **Word**: giải nén bằng `jszip` (đã có, đưa lên `dependencies`), đọc `word/document.xml`. Mỗi đoạn `<w:p>` thành
  `{ text, runs: [{ text, bold, underline, color, highlight, shading }] }`. Ký tự đặc biệt XML được giải mã.
  Bảng (`<w:tbl>`): mỗi ô là một đoạn (để đọc được bảng đáp án). Có `<m:oMath>` / `<w:object>` / `<w:drawing>` trong đoạn
  → gắn cờ `hasMath` / `hasImage` cho câu chứa đoạn đó.
- **PDF**: thư viện đọc PDF chạy trong Node (gợi ý `unpdf`, bọc `pdf.js`; tắt chạy mã: `isEvalSupported: false`),
  ghép chữ theo dòng (theo toạ độ y), mỗi dòng là một đoạn **không có định dạng**. Giới hạn trang (ví dụ 60) và thời gian đọc.
  Không có chữ nào → báo "File PDF không có chữ (có thể là ảnh scan), không đọc được".

### 4.3 Nhận diện câu và đáp án (hàm thuần, test kỹ) — `src/lib/doc-import/`

**Câu**: dòng bắt đầu bằng `Câu <số>` (có/không `:` `.`, không phân biệt hoa thường; chấp nhận "Bài", "Question" thì không).
Phần còn lại của dòng và các dòng tiếp theo **trước phương án A** là nội dung câu.

**Phương án**: dòng bắt đầu bằng `A`/`B`/`C`/`D` + (dấu cách | `.` | `)` | `:`), chấp nhận chữ cái thừa dính liền kiểu
`Aa.`, `Cb.`, `Df.` (bỏ phần thừa). Dòng không bắt đầu bằng mẫu nào → **nối vào mục đang đọc** (nội dung câu hoặc phương án trước).
Trường hợp chữ cái ở **cuối dòng** (như câu 6 của file mẫu: "Xanh Ximông, S. Phuriê, R. Oen D") khi câu đang thiếu đúng
phương án đó → nhận là phương án đó. Mỗi câu phải có đủ A, B, C, D theo thứ tự; nếu không → đánh dấu lỗi.
Dòng "Đáp án: …"/"ĐA: …", tiêu đề phần ("PHẦN I…"), dòng trống bị bỏ qua khi nối.

**Đáp án** (theo thứ tự ưu tiên, nguồn nào cho kết quả thì dùng, mâu thuẫn giữa các nguồn → đánh dấu):
1. Dòng `Đáp án: B` / `ĐA: B` ngay trong câu.
2. **Bảng đáp án** cuối đề: các cặp `số` + `chữ cái` (ví dụ `1.B 2.C`, `1-B`, `1B`, hoặc bảng 2 hàng số/chữ).
3. **Định dạng** (chỉ Word): phương án duy nhất có highlight / tô nền / gạch chân / màu chữ khác / in đậm **mà ba phương án
   còn lại không có**. So sánh tương đối trong câu (in đậm cả 4 thì không tính). Chỉ một phần phương án có định dạng
   (ví dụ chữ cái "D" tô vàng) vẫn tính cho phương án đó.
4. Không nguồn nào → câu "**chưa rõ đáp án**" (bắt buộc giáo viên chọn ở bước xem trước).

**Cờ cảnh báo từng câu** (hiện ở xem trước), chia 3 mức:
- **Đỏ – phải xử lý trước khi nhập** (chọn đáp án hoặc bỏ tích): chưa rõ đáp án; đáp án mâu thuẫn giữa các nguồn.
- **Chặn – không tích được**: thiếu/thừa phương án; dạng chưa hỗ trợ (có ý a) b) c) d) hoặc không có phương án).
- **Vàng – chỉ để giáo viên để ý, không chặn**: đã tự sửa bố cục (chữ cái ở cuối dòng, bỏ chữ cái thừa `Aa.`). *Quyết định khi làm:* nối dòng bị ngắt **không** gắn cờ vì 83/150 câu của file mẫu bị ngắt dòng, cờ sẽ thành nhiễu;
  có công thức Word / hình ảnh (nội dung có thể thiếu); có ký tự `$` (đã tự giữ nguyên là chữ, xem dưới).
- **Trùng ngân hàng**: tự bỏ tích, ghi "đã có trong ngân hàng" (xem mục 4.1 về tạo đề).

**Ký tự `$`**: trong Word/PDF, `$` luôn là chữ thường (công thức Word không dùng `$`), nên khi chuyển sang dòng mẫu tự đổi `$` → `\$`
(`math-split.ts` đã hiểu `\$` là dấu đô la thường) để hiển thị đúng như file. Kiểm trùng dùng nội dung đã đổi, nhất quán cả hai chiều.

**Cảnh báo chung**: số thứ tự câu nhảy cóc/trùng; tổng số câu > `MAX_IMPORT_ROWS`.

### 4.4 Giao diện

Trang `/teacher/questions/import` (form hiện có): ô chọn file nhận `.xlsx,.docx,.pdf`, chữ hướng dẫn cập nhật.
Với Word/PDF, sau khi đọc hiện **khu xem trước** ngay trên trang:

```
Đã đọc 150 câu từ "150cauhoiTN.docx" · 148 sẵn sàng · 2 cần xem lại        [Bỏ chọn câu trùng]
☑ Câu 1  Những phát minh nào ... tiền đề cho sự ra đời của CNXHKH?
          A ...  B ...  C ...  (D) Cả A, B và C       Đáp án: [D ▾]
☑ Câu 6  ⚠ Chữ cái phương án ở cuối dòng – hãy kiểm tra   Đáp án: [D ▾]
☐ Câu 56 ⚠ Đã có trong ngân hàng
...
☐ Tạo luôn đề thi: [150cauhoiTN          ]  (điểm chia đều thành 10)
[Nhập 148 câu]   [Chọn file khác]
```
Ở xem trước giáo viên **chỉ được chọn lại đáp án và bỏ tích câu** (người dùng chọn); không sửa chữ câu hỏi/phương án.
Câu đọc sai chữ có cảnh báo vàng: bỏ tích, hoặc nhập rồi sửa sau trong ngân hàng câu hỏi.
Câu đánh dấu đỏ phải xử lý (chọn đáp án hoặc bỏ tích) trước khi nút Nhập bật. Sau khi nhập: thông báo số câu, link
tới ngân hàng câu hỏi (và tới đề vừa tạo nếu có). Chạy tốt ở 375px (mỗi câu một thẻ).

### 4.5 An toàn

- Chỉ giáo viên (`requireRole("TEACHER")`); câu và đề luôn thuộc người đang đăng nhập.
- Giới hạn file: Word và PDF ≤ 4 MB, PDF ≤ 60 trang; `.docx` qua `isSafeZip` trước khi giải nén. Server Action của Next
  mặc định chỉ nhận ~1 MB: đặt `experimental.serverActions.bodySizeLimit = "5mb"` trong `next.config.ts` (đọc tài liệu Next 16
  trong `node_modules/next/dist/docs/` để đúng tên khóa), máy chủ vẫn tự kiểm kích thước từng loại file.
- Bước xác nhận chỉ nhận dữ liệu dạng dòng, chạy lại toàn bộ kiểm tra (Zod qua `parseQuestionForm`), không nhận id hay cờ từ trình duyệt.
- PDF: tắt `eval`, không tải font/tài nguyên ngoài.

### 4.6 Kiểm thử

- Hàm thuần (`src/lib/doc-import/*.test.ts`): đọc đoạn Word từ XML mẫu nhỏ (định dạng, bảng, giải mã ký tự); nhận diện câu
  (ngắt dòng, `Aa.`, chữ cái cuối dòng, thiếu phương án, câu Đúng/Sai bị đánh dấu chưa hỗ trợ); đáp án theo 4 nguồn và mâu thuẫn;
  chuyển sang dòng `TEMPLATE_HEADER` và qua được `parseImportRows`.
- **File mẫu thật**: copy `150cauhoiTN.docx` vào `src/lib/doc-import/__fixtures__/` và commit (người dùng cung cấp file này để
  làm mẫu; repo chỉ ở máy, không công khai). Test đọc ra đúng 150 câu, đáp án khớp với **danh sách đáp án lấy độc lập**:
  một script dùng một lần (không dùng code của bộ đọc) liệt kê phương án được tô vàng của từng câu, người làm kiểm tra tay
  ngẫu nhiên vài câu so với file mở bằng Word, rồi ghi danh sách 150 chữ cái thẳng vào test. Kiểm riêng câu 6 và các câu `Aa.`.
- PDF: một file PDF nhỏ tự tạo (có "Đáp án:" và bảng đáp án) làm fixture; test đọc chữ + nhận diện.
- Tích hợp (`scripts/integration.ts`): xác nhận nhập lưu đúng số câu, tạo đề đúng điểm, trùng bị báo, giáo viên khác không thấy.
- Thử tay: đưa `150cauhoiTN.docx` vào trang, xem trước, nhập + tạo đề, giao bài, học sinh làm được.

## 5. Phương án đã cân nhắc

| Cách | Mô tả | Đánh đổi |
|---|---|---|
| **A. Bộ đọc linh hoạt + xem trước (chọn)** | Nhận ra cấu trúc đề tự gõ, đáp án theo nhiều cách, giáo viên duyệt trước khi lưu | Nhiều việc nhất; dùng được với file thật |
| B. Chỉ nhận Word/PDF theo mẫu cố định | Đơn giản, chắc chắn | Giáo viên phải soạn lại đề, trái mục đích |
| C. Đổi Word/PDF ra Excel mẫu để tự sửa | Dùng lại luồng Excel | Thêm một bước sửa file cho giáo viên |

Người dùng chọn **A**.

## 6. Quyết định do Claude đưa ra (người dùng kiểm tra lại)

- Phiên bản này chỉ nhập **câu chọn 1 đáp án** từ Word/PDF; Đúng/Sai và trả lời ngắn vẫn qua Excel.
- **Môn học**: giáo viên chọn trong 9 môn THPT đang có. File mẫu là môn đại học (CNXHKH) sẽ phải chọn môn gần nhất
  (ví dụ "Giáo dục kinh tế và pháp luật"); không thêm chức năng tạo môn mới.
- Mức độ mặc định "Thông hiểu", chuyên đề để trống (giáo viên sửa sau trong ngân hàng nếu cần).
- Đề tạo kèm: tên = tên file, điểm chia đều thành 10, thứ tự theo file, không tự giao bài.
- PDF dùng thư viện `unpdf` (hoặc tương đương chạy được trên Node và Vercel), người làm kiểm tra lại trước khi cài.
- **Thứ tự làm**: Word trước (có file mẫu nghiệm thu), PDF là các task sau cùng trong kế hoạch, dùng chung bộ nhận diện câu.
- Câu trùng ngân hàng: không tạo lại; đề tạo kèm dùng luôn câu đã có (mục 4.1).
- Mức cảnh báo đỏ / chặn / vàng như mục 4.3; tự đổi `$` thành `\$`.
- Commit file mẫu `150cauhoiTN.docx` làm dữ liệu kiểm thử.

## 7. Để lại cho người làm

- Cấu trúc file trong `src/lib/doc-import/`, kiểu dữ liệu chi tiết, cách ghép dòng PDF theo toạ độ.
- Kiểu dáng khu xem trước theo các thành phần hiện có.
