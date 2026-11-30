import { verifyAccessToken, type AuthTokenPayload } from "@repo/auth";
import { cookies } from "next/headers";

/** Cookie httpOnly do route handler `/api/auth/*` ghi sau khi đăng nhập. */
export const AUTH_COOKIE = "ecom_token";
/** Refresh token (opaque) — browser không đọc được, chỉ server dùng để gia hạn. */
export const AUTH_REFRESH_COOKIE = "ecom_refresh";

export interface ServerSession {
  token: string;
  user: AuthTokenPayload;
}

/**
 * Đọc + verify access token trong Server Component.
 * Chữ ký được kiểm tra bằng JWT_SECRET nên cookie giả không dùng được.
 */
export const getSession = async (): Promise<ServerSession | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE)?.value;

  if (!token) return null;

  const user = verifyAccessToken(token);

  if (!user) return null;

  return { token, user };
};
