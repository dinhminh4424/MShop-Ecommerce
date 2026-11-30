/**
 * Lấy access token từ route handler cùng site (`/api/auth/token`) để xác thực
 * handshake Socket.IO.
 *
 * Vì sao cần: cookie `ecom_token` là httpOnly và chỉ thuộc domain frontend;
 * khi chat-service ở origin khác (vd. domain Amplify ↔ domain API) browser
 * không gửi cookie sang socket. Token lấy qua fetch cùng site rồi truyền trong
 * `auth` của handshake — chat-service đã hỗ trợ `handshake.auth.token`.
 */
export const fetchSocketToken = async (): Promise<string | null> => {
  try {
    const response = await fetch("/api/auth/token", { cache: "no-store" });

    if (!response.ok) return null;

    const data = (await response.json()) as { token?: string };

    return data.token ?? null;
  } catch {
    return null;
  }
};
