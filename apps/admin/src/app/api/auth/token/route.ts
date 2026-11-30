import { NextResponse } from "next/server";

import { resolveSession } from "@/lib/auth-server";

/**
 * Trả access token cho browser để xác thực Socket.IO khi chat-service nằm ở
 * origin khác (domain Amplify ≠ domain API). Chỉ dùng cho handshake socket,
 * không dùng cho gọi REST — REST vẫn đi qua `/api/proxy` cùng site.
 */
export const dynamic = "force-dynamic";

export const GET = async (): Promise<Response> => {
  const { token, setCookies } = await resolveSession();

  const response = token
    ? NextResponse.json(
        { token },
        { headers: { "cache-control": "no-store" } },
      )
    : NextResponse.json(
        { message: "You are not logged in!" },
        { status: 401, headers: { "cache-control": "no-store" } },
      );

  setCookies.forEach((cookie) =>
    response.headers.append("Set-Cookie", cookie),
  );

  return response;
};
