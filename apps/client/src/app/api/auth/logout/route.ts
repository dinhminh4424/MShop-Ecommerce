import { NextResponse } from "next/server";

import {
  buildClearedSessionCookies,
  readSessionTokens,
} from "@/lib/auth-cookies";
import { revokeRefreshToken } from "@/lib/auth-server";

/** Thu hồi refresh token phía auth-service rồi xoá cookie. Luôn trả 204. */
export const POST = async (): Promise<Response> => {
  const { refreshToken } = await readSessionTokens();

  if (refreshToken) {
    await revokeRefreshToken(refreshToken);
  }

  const response = new NextResponse(null, { status: 204 });

  buildClearedSessionCookies().forEach((cookie) =>
    response.headers.append("Set-Cookie", cookie),
  );

  return response;
};
