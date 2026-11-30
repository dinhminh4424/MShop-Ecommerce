import { verifyAccessToken } from "@repo/auth";
import type { AuthClientSession } from "@repo/types";
import { NextResponse } from "next/server";

import { fetchCurrentUser, resolveSession } from "@/lib/auth-server";

/**
 * Trạng thái đăng nhập dashboard (đọc từ cookie httpOnly dùng chung với
 * storefront, tự gia hạn nếu cần).
 *
 * Không kiểm tra role ở đây và cũng không xoá cookie khi thiếu quyền: khách
 * đang đăng nhập ở storefront mở nhầm dashboard sẽ bị layout chuyển sang
 * `/unauthorized` mà vẫn giữ nguyên phiên mua hàng.
 */
export const GET = async (): Promise<Response> => {
  const { token, setCookies } = await resolveSession();

  const unauthorized = (): Response => {
    const response = NextResponse.json(
      { message: "You are not logged in!" },
      { status: 401 },
    );

    setCookies.forEach((cookie) =>
      response.headers.append("Set-Cookie", cookie),
    );

    return response;
  };

  if (!token) return unauthorized();

  const [user, payload] = await Promise.all([
    fetchCurrentUser(token),
    Promise.resolve(verifyAccessToken(token)),
  ]);

  if (!user || !payload) return unauthorized();

  const body: AuthClientSession & { renewed: boolean } = {
    user,
    expiresAt: payload.exp * 1000,
    // `true` khi vừa rotate refresh token → client cần render lại Server Component
    renewed: setCookies.length > 0,
  };

  const response = NextResponse.json(body);

  setCookies.forEach((cookie) => response.headers.append("Set-Cookie", cookie));

  return response;
};
