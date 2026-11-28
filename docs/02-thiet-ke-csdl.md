# Thiết kế cơ sở dữ liệu

## Sơ đồ ERD

```mermaid
erDiagram
    USER ||--o{ QUESTION : "soạn"
    USER ||--o{ EXAM : "tạo"
    USER ||--o{ ATTEMPT : "làm bài"
    USER ||--o{ CLASS : "làm chủ nhiệm"
    USER ||--o{ CLASS_MEMBER : "tham gia"
    CLASS ||--o{ CLASS_MEMBER : "có"
    CLASS ||--o{ ASSIGNMENT : "được giao"
    SUBJECT ||--o{ QUESTION : "thuộc"
    SUBJECT ||--o{ EXAM : "thuộc"
    QUESTION ||--o{ OPTION : "có"
    EXAM ||--o{ EXAM_QUESTION : "gồm"
    QUESTION ||--o{ EXAM_QUESTION : "nằm trong"
    EXAM ||--o{ ASSIGNMENT : "được giao"
    ASSIGNMENT ||--o{ ATTEMPT : "có"
    ATTEMPT ||--o{ ANSWER : "gồm"
    QUESTION ||--o{ ANSWER : "được trả lời"

    USER {
        string id PK
        string name
        string email UK
        string passwordHash
        enum role "TEACHER, STUDENT, ADMIN"
        datetime createdAt
    }
    SUBJECT {
        string id PK
        string name UK "Toán, Vật lí, ..."
    }
    QUESTION {
        string id PK
        string authorId FK
        string subjectId FK
        enum type "SINGLE_CHOICE, TRUE_FALSE, SHORT_ANSWER"
        text content
        string imageUrl
        text explanation
        string topic
        enum level "NHAN_BIET, THONG_HIEU, VAN_DUNG, VAN_DUNG_CAO"
        string correctText "chỉ cho SHORT_ANSWER"
        datetime createdAt
    }
    OPTION {
        string id PK
        string questionId FK
        string label "A, B, C, D hoặc a, b, c, d"
        text content
        boolean isCorrect
    }
    EXAM {
        string id PK
        string ownerId FK
        string subjectId FK
        string title
        text description
        datetime createdAt
    }
    EXAM_QUESTION {
        string examId FK
        string questionId FK
        int position
        float points
    }
    CLASS {
        string id PK
        string teacherId FK
        string subjectId FK "có thể trống"
        string name
        string schoolYear "ví dụ 2026-2027"
        string joinCode UK "mã lớp 6 ký tự"
        boolean joinEnabled "bật/tắt cho vào lớp"
        boolean autoApprove "true: vào luôn, false: giáo viên duyệt"
        boolean isArchived
        datetime createdAt
    }
    CLASS_MEMBER {
        string classId FK
        string studentId FK
        enum status "PENDING, APPROVED"
        datetime joinedAt
    }
    ASSIGNMENT {
        string id PK
        string examId FK
        string classId FK "trống = mở cho mọi người có mã"
        string code UK "mã 6 ký tự"
        datetime openAt
        datetime closeAt
        int durationMin
        int maxAttempts
        boolean shuffleQuestions
        boolean shuffleOptions
        enum showAnswers "AFTER_SUBMIT, AFTER_CLOSE, NEVER"
        boolean isActive
    }
    ATTEMPT {
        string id PK
        string assignmentId FK
        string studentId FK
        datetime startedAt
        datetime deadlineAt "startedAt + durationMin"
        datetime submittedAt
        float score
        enum status "IN_PROGRESS, SUBMITTED"
        int tabLeaveCount
        json questionOrder "thứ tự câu đã xáo"
        int attemptNo "lần làm thứ mấy, duy nhất theo (bài giao, học sinh, attemptNo)"
    }
    ANSWER {
        string id PK
        string attemptId FK
        string questionId FK
        json selected "id đáp án đã chọn, hoặc {a:true,b:false,...}"
        string textAnswer
        float score
        boolean isCorrect
    }
```

## Quy tắc quan trọng

| Quy tắc | Lý do |
|---|---|
| `OPTION.isCorrect` và `QUESTION.correctText` không bao giờ trả về trình duyệt khi `ATTEMPT.status = IN_PROGRESS` | Chống lộ đáp án |
| `ATTEMPT.deadlineAt` tính ở máy chủ khi bắt đầu; mọi lần lưu đáp án hoặc nộp bài sau thời điểm này (cộng 5 giây du di) bị từ chối | Chống gian lận thời gian |
| Ràng buộc duy nhất (`attemptId`, `questionId`) trên `ANSWER` | Mỗi câu một bản ghi, lưu lại thì ghi đè |
| Số `ATTEMPT` của một học sinh trong một `ASSIGNMENT` không vượt `maxAttempts`; ràng buộc duy nhất `(assignmentId, studentId, attemptNo)` chặn mở nhiều tab bấm bắt đầu cùng lúc | Giới hạn số lần làm |
| `TRUE_FALSE`: 4 `OPTION` nhãn a–d, mỗi `OPTION.isCorrect` là đáp án Đúng (true) hoặc Sai (false) của ý đó | Mô hình hóa câu Đúng/Sai |
| Đề đã được giao thì không cho sửa danh sách câu (chỉ nhân bản đề) | Giữ kết quả đã chấm nhất quán |
| Xóa mềm cho `QUESTION` đã nằm trong đề | Tránh mất dữ liệu bài đã làm |
| `CLASS_MEMBER` có khóa chính (`classId`, `studentId`) | Một học sinh chỉ vào một lớp một lần |
| `ASSIGNMENT.classId` khác trống thì chỉ `CLASS_MEMBER.status = APPROVED` mới bắt đầu được `ATTEMPT` | Giới hạn bài theo lớp |
| Chỉ `CLASS.teacherId` được xem thành viên, bảng điểm của lớp và giao bài cho lớp đó | Phân quyền |
| Lớp đã lưu trữ (`isArchived`) không nhận thành viên mới, không giao bài mới, vẫn xem được kết quả cũ | Giữ dữ liệu lịch sử |
| Học sinh bị xóa khỏi lớp vẫn giữ nguyên các `ATTEMPT` đã làm | Không mất điểm |

## Cách chấm điểm (tóm tắt)

- `SINGLE_CHOICE`: đúng thì `score = points`.
- `TRUE_FALSE`: đếm số ý đúng `k`, `score = points × {0:0, 1:0.10, 2:0.25, 3:0.50, 4:1.00}[k]`.
- `SHORT_ANSWER`: chuẩn hóa chuỗi (bỏ khoảng trắng, đổi `,` thành `.`), so khớp với `correctText`, đúng thì `score = points`.
- `ATTEMPT.score` = tổng `ANSWER.score`, quy về thang 10.

## Sau này (không làm ở MVP)
Nhiều giáo viên cùng dạy một lớp (cần thêm bảng `CLASS_TEACHER`), thông báo và bảng tin của lớp.
