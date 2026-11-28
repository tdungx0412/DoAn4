"use client";

// Trang lỗi cuối cùng, dùng khi chính layout gốc bị lỗi. Thay thế cả layout nên phải tự có <html>, <body>
// và tự định kiểu bằng style nội tuyến (không dùng được Tailwind ở đây).
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="vi">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#f8fafc",
          color: "#0f172a",
          textAlign: "center",
          padding: "16px",
        }}
      >
        <main role="alert">
          <title>Có lỗi xảy ra | Luyện thi THPT</title>
          <h1 style={{ fontSize: 24, marginBottom: 8 }}>Có lỗi xảy ra</h1>
          <p style={{ maxWidth: 420, margin: "0 auto 16px", color: "#475569" }}>
            Hệ thống đang gặp sự cố. Hãy thử lại sau ít giây.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              minHeight: 44,
              padding: "10px 24px",
              border: 0,
              borderRadius: 8,
              background: "#ea580c",
              color: "#fff",
              fontWeight: 600,
              fontSize: 16,
              cursor: "pointer",
            }}
          >
            Thử lại
          </button>
        </main>
      </body>
    </html>
  );
}
