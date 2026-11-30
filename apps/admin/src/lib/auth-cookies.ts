import type { AuthSession } from "@repo/types";
import { cookies } from "next/headers";

import { AUTH_COOKIE, AUTH_REFRESH_COOKIE } from "./session";

const isProduction = () => process.env.NODE_ENV === "production";

/**
 * Cookie httpOnly: browser không đọc được token, mọi request API đi qua
 * proxy cùng site (`/api/proxy/...`) và Next tự gắn `Authorization`.
 */
const serializeCookie = (
  name: string,
  value: string,
  expiresAtMs: number,
): string => {
  const maxAge = Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000));
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];

  // `Secure` sẽ làm browser bỏ qua cookie khi dev trên http://localhost
  if (isProduction()) parts.push("Secure");

  return parts.join("; ");
};

/** Set-Cookie cho access token + refresh token vừa được auth-service phát hành. */
export const buildSessionCookies = (session: AuthSession): string[] => [
  serializeCookie(AUTH_COOKIE, session.token, session.expiresAt),
  serializeCookie(
    AUTH_REFRESH_COOKIE,
    session.refreshToken,
    session.refreshExpiresAt,
  ),
];

/** Set-Cookie xoá cả 2 cookie (logout / refresh token không còn hợp lệ). */
export const buildClearedSessionCookies = (): string[] => [
  serializeCookie(AUTH_COOKIE, "", 0),
  serializeCookie(AUTH_REFRESH_COOKIE, "", 0),
];

export interface SessionTokens {
  accessToken: string | null;
  refreshToken: string | null;
}

export const readSessionTokens = async (): Promise<SessionTokens> => {
  const cookieStore = await cookies();

  return {
    accessToken: cookieStore.get(AUTH_COOKIE)?.value ?? null,
    refreshToken: cookieStore.get(AUTH_REFRESH_COOKIE)?.value ?? null,
  };
};
