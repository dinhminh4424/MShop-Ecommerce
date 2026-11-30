/**
 * Danh sách origin được phép gọi API/socket, cấu hình qua ALLOWED_ORIGINS
 * (phân tách bằng dấu phẩy) để chạy được cả localhost và domain production.
 */
const DEFAULT_ORIGINS = ["http://localhost:3002", "http://localhost:3003"];

export const ALLOWED_ORIGINS = (
  process.env.ALLOWED_ORIGINS ?? DEFAULT_ORIGINS.join(",")
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
