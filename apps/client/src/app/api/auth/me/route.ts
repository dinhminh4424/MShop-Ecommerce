import { verifyAccessToken } from "@repo/auth";
import type { AuthClientSession } from "@repo/types";
import { NextResponse } from "next/server";

import {
  AUTH_SERVICE_URL,
  resolveSession,
  fetchCurrentUser,
} from "@/lib/auth-server";

/** Trạng thái đăng nhập hiện tại (đọc từ cookie httpOnly, tự gia hạn nếu cần). */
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

/** Cập nhật hồ sơ của chính mình (tên, ảnh) — auth-service chỉ nhận các trường an toàn. */
export const PATCH = async (request: Request): Promise<Response> => {
  const { token, setCookies } = await resolveSession();

  const withCookies = (body: unknown, status: number): Response => {
    const response = NextResponse.json(body, { status });

    setCookies.forEach((cookie) =>
      response.headers.append("Set-Cookie", cookie),
    );

    return response;
  };

  if (!token) {
    return withCookies({ message: "You are not logged in!" }, 401);
  }

  const payload = await request.json().catch(() => null);

  if (!payload) {
    return withCookies({ message: "Invalid request body!" }, 400);
  }

  const upstream = await fetch(`${AUTH_SERVICE_URL}/auth/me`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  const data = await upstream.json().catch(() => null);

  return withCookies(
    data ?? { message: "Failed to update profile!" },
    upstream.status,
  );
};
