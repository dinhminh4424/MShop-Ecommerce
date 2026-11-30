import { LoginSchema, type AuthClientSession } from "@repo/types";
import { NextResponse } from "next/server";

import { buildSessionCookies } from "@/lib/auth-cookies";
import {
  AuthServiceError,
  loginWithService,
  revokeRefreshToken,
} from "@/lib/auth-server";

export const POST = async (request: Request): Promise<Response> => {
  const body = await request.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Invalid input!" },
      { status: 400 },
    );
  }

  try {
    const session = await loginWithService(parsed.data);

    // Dashboard chỉ dành cho admin: không set cookie, thu hồi token vừa phát hành
    if (session.user.role !== "admin") {
      await revokeRefreshToken(session.refreshToken);

      return NextResponse.json(
        { message: "Tài khoản này không có quyền truy cập dashboard." },
        { status: 403 },
      );
    }

    const payload: AuthClientSession = {
      user: session.user,
      expiresAt: session.expiresAt,
    };

    const response = NextResponse.json(payload);

    // Token chỉ nằm trong cookie httpOnly dùng chung với storefront
    buildSessionCookies(session).forEach((cookie) =>
      response.headers.append("Set-Cookie", cookie),
    );

    return response;
  } catch (error) {
    const status = error instanceof AuthServiceError ? error.status : 500;

    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "Sign in failed, try again!",
      },
      { status },
    );
  }
};
