import { RegisterSchema, type AuthClientSession } from "@repo/types";
import { NextResponse } from "next/server";

import { buildSessionCookies } from "@/lib/auth-cookies";
import { AuthServiceError, registerWithService } from "@/lib/auth-server";

export const POST = async (request: Request): Promise<Response> => {
  const body = await request.json().catch(() => null);
  const parsed = RegisterSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Invalid input!" },
      { status: 400 },
    );
  }

  try {
    const session = await registerWithService(parsed.data);

    const payload: AuthClientSession = {
      user: session.user,
      expiresAt: session.expiresAt,
    };

    const response = NextResponse.json(payload, { status: 201 });

    buildSessionCookies(session).forEach((cookie) =>
      response.headers.append("Set-Cookie", cookie),
    );

    return response;
  } catch (error) {
    const status = error instanceof AuthServiceError ? error.status : 500;

    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "Sign up failed, try again!",
      },
      { status },
    );
  }
};
