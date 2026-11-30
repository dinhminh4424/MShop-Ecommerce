import { LoginSchema, type AuthClientSession } from "@repo/types";
import { NextResponse } from "next/server";

import { buildSessionCookies } from "@/lib/auth-cookies";
import { AuthServiceError, loginWithService } from "@/lib/auth-server";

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

    const payload: AuthClientSession = {
      user: session.user,
      expiresAt: session.expiresAt,
    };

    const response = NextResponse.json(payload);

    // Token chỉ nằm trong cookie httpOnly — response không chứa token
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
