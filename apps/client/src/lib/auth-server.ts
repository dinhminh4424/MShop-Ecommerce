import { verifyAccessToken } from "@repo/auth";
import type {
  AuthSession,
  AuthUser,
  LoginInput,
  RegisterInput,
} from "@repo/types";

import {
  buildClearedSessionCookies,
  buildSessionCookies,
  readSessionTokens,
} from "./auth-cookies";

/** URL auth-service phía server. Chỉ dùng trong Server Component / route handler. */
export const AUTH_SERVICE_URL =
  process.env.AUTH_SERVICE_URL ?? "http://localhost:8003";

/** Lỗi từ auth-service, giữ nguyên status để route handler trả lại cho browser. */
export class AuthServiceError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "AuthServiceError";
    this.status = status;
  }
}

const postAuth = async <TBody extends object>(
  path: string,
  body: TBody,
): Promise<AuthSession> => {
  const res = await fetch(`${AUTH_SERVICE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new AuthServiceError(
      data?.message ?? "Request failed, please try again!",
      res.status,
    );
  }

  return data as AuthSession;
};

export const loginWithService = (input: LoginInput): Promise<AuthSession> =>
  postAuth("/auth/login", input);

export const registerWithService = (
  input: RegisterInput,
): Promise<AuthSession> => postAuth("/auth/register", input);

export const refreshWithService = (
  refreshToken: string,
): Promise<AuthSession> => postAuth("/auth/refresh", { refreshToken });

/** Thu hồi refresh token phía auth-service; lỗi mạng không quan trọng khi logout. */
export const revokeRefreshToken = async (
  refreshToken: string,
): Promise<void> => {
  try {
    await fetch(`${AUTH_SERVICE_URL}/auth/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });
  } catch {
    // Bỏ qua: cookie vẫn bị xoá ở phía browser
  }
};

/**
 * Single-flight: nhiều request song song dùng cùng refresh token chỉ rotate
 * MỘT lần. Nếu rotate 2 lần, lần thứ hai sẽ bị coi là reuse và thu hồi
 * toàn bộ phiên của user.
 */
const inFlightRefreshes = new Map<string, Promise<AuthSession>>();

export const rotateRefreshToken = (
  refreshToken: string,
): Promise<AuthSession> => {
  const existing = inFlightRefreshes.get(refreshToken);

  if (existing) return existing;

  const promise = refreshWithService(refreshToken).finally(() => {
    inFlightRefreshes.delete(refreshToken);
  });

  inFlightRefreshes.set(refreshToken, promise);

  return promise;
};

export interface ResolvedSession {
  token: string | null;
  /** Set-Cookie cần gắn vào response (rotation mới hoặc xoá cookie hỏng). */
  setCookies: string[];
}

/**
 * Lấy access token còn hiệu lực từ cookie; hết hạn thì đổi refresh token.
 * Dùng chung cho proxy API và route handler `/api/auth/me`.
 */
export const resolveSession = async (): Promise<ResolvedSession> => {
  const { accessToken, refreshToken } = await readSessionTokens();

  if (accessToken && verifyAccessToken(accessToken)) {
    return { token: accessToken, setCookies: [] };
  }

  if (!refreshToken) {
    return {
      token: null,
      setCookies: accessToken ? buildClearedSessionCookies() : [],
    };
  }

  try {
    const session = await rotateRefreshToken(refreshToken);

    return { token: session.token, setCookies: buildSessionCookies(session) };
  } catch {
    return { token: null, setCookies: buildClearedSessionCookies() };
  }
};

/** Lấy user đầy đủ (tên, ảnh…) từ auth-service bằng access token. */
export const fetchCurrentUser = async (
  token: string,
): Promise<AuthUser | null> => {
  const res = await fetch(`${AUTH_SERVICE_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!res.ok) return null;

  const data = await res.json().catch(() => null);

  return (data?.user ?? null) as AuthUser | null;
};

/**
 * Chặn login-CSRF khi route nhận refresh token từ body (migrate phiên cũ):
 * chỉ chấp nhận request có `Origin` trùng host hiện tại.
 */
export const isSameOriginRequest = (request: Request): boolean => {
  const origin = request.headers.get("origin");

  if (!origin) return true;

  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
};
