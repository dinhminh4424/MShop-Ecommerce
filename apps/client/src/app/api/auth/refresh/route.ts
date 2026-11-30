import type { AuthClientSession } from "@repo/types";
import { NextResponse } from "next/server";

import {
  buildClearedSessionCookies,
  buildSessionCookies,
  readSessionTokens,
} from "@/lib/auth-cookies";
import { isSameOriginRequest, rotateRefreshToken } from "@/lib/auth-server";

/**
 * Refresh token cũ do bản trước lưu trong localStorage (`ecom.auth.session`).
 * Chỉ nhận qua body khi request cùng origin — tránh login-CSRF.
 */
const readLegacyRefreshToken = async (
  request: Request,
): Promise<string | null> => {
  if (!isSameOriginRequest(request)) return null;

  const body = (await request.json().catch(() => null)) as {
    refreshToken?: unknown;
  } | null;

  return typeof body?.refreshToken === "string" && body.refreshToken
    ? body.refreshToken
    : null;
};

/**
 * Đổi refresh token (httpOnly cookie) lấy access token mới.
 * `rotateRefreshToken` là single-flight nên gọi song song không bị coi là reuse.
 */
export const POST = async (request: Request): Promise<Response> => {
  const { refreshToken: cookieToken } = await readSessionTokens();
  // Cookie là nguồn chính; body chỉ dùng một lần để migrate phiên cũ
  const refreshToken = cookieToken ?? (await readLegacyRefreshToken(request));

  if (!refreshToken) {
    return NextResponse.json(
      { message: "You are not logged in!" },
      { status: 401 },
    );
  }

  try {
    const session = await rotateRefreshToken(refreshToken);

    const payload: AuthClientSession = {
      user: session.user,
      expiresAt: session.expiresAt,
    };

    const response = NextResponse.json(payload);

    buildSessionCookies(session).forEach((cookie) =>
      response.headers.append("Set-Cookie", cookie),
    );

    return response;
  } catch (error) {
    const response = NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Session expired, please sign in again!",
      },
      { status: 401 },
    );

    // Refresh token hỏng/hết hạn → xoá luôn để browser không gửi lại
    buildClearedSessionCookies().forEach((cookie) =>
      response.headers.append("Set-Cookie", cookie),
    );

    return response;
  }
};
