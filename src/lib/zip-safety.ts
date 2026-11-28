// File .xlsx thực chất là file nén zip. Một "bom nén" là file zip vài chục KB nhưng khi giải nén ra hàng GB,
// làm hết bộ nhớ của máy chủ. Hàm này đọc bảng thư mục ở CUỐI file zip để biết TRƯỚC KHI giải nén tổng kích thước
// sau khi giải nén mà file khai báo; nếu quá lớn thì từ chối, không cần giải nén gì cả.
// (Thư viện giải nén cũng kiểm tra kích thước thật có khớp khai báo, nên khai báo gian không qua được.)

export const MAX_UNCOMPRESSED_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_ZIP_ENTRIES = 200;

const EOCD_SIG = 0x06054b50;
const CENTRAL_SIG = 0x02014b50;

/**
 * Tổng kích thước (byte) sau khi giải nén mà file zip khai báo, hoặc null nếu file hỏng, không phải zip,
 * dùng ZIP64 (không hỗ trợ), hoặc có quá nhiều tệp bên trong.
 */
export function zipDeclaredSize(bytes: Uint8Array): number | null {
  if (bytes.length < 22) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Tìm "End of central directory" từ cuối file lùi lên (có thể có chú thích dài tới 65535 byte).
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) {
    if (view.getUint32(i, true) === EOCD_SIG) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) return null;

  const entries = view.getUint16(eocd + 10, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  if (entries === 0xffff || cdOffset === 0xffffffff) return null; // ZIP64
  if (entries === 0 || entries > MAX_ZIP_ENTRIES) return null;

  let p = cdOffset;
  let total = 0;
  for (let n = 0; n < entries; n++) {
    if (p + 46 > bytes.length || view.getUint32(p, true) !== CENTRAL_SIG) return null;
    const uncompressed = view.getUint32(p + 24, true);
    if (uncompressed === 0xffffffff) return null;
    total += uncompressed;
    p += 46 + view.getUint16(p + 28, true) + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
  }
  return total;
}

/** File có vẻ là .xlsx an toàn để giải nén không: bắt đầu bằng chữ ký zip và kích thước giải nén khai báo trong giới hạn. */
export function isSafeZip(bytes: Uint8Array): boolean {
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) return false;
  const size = zipDeclaredSize(bytes);
  return size !== null && size <= MAX_UNCOMPRESSED_BYTES;
}
