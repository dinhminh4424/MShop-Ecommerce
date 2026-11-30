"use client";

import type { AuthClientSession, AuthUser, LoginInput } from "@repo/types";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

/**
 * Toàn bộ thao tác auth đi qua route handler cùng site.
 * Token nằm trong cookie httpOnly dùng chung với storefront (`ecom_token`),
 * JS không đọc được và không cần lưu localStorage.
 */
const AUTH_BASE = "/api/auth";

/** Gia hạn trước khi access token hết hạn 60s để SSR luôn thấy cookie hợp lệ. */
const REFRESH_SKEW_MS = 60_000;

/**
 * Bản trước khi chuyển sang cookie httpOnly lưu cả phiên ở localStorage.
 * Chỉ đọc một lần để migrate sang cookie, sau đó xoá hẳn.
 */
const LEGACY_STORAGE_KEY = "ecom.auth.session";

const nowMs = () => Date.now();

const readLegacyRefreshToken = (): string | null => {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);

    if (!raw) return null;

    const parsed = JSON.parse(raw) as {
      refreshToken?: unknown;
      refreshExpiresAt?: unknown;
    };
    const expiresAt =
      typeof parsed?.refreshExpiresAt === "number"
        ? parsed.refreshExpiresAt
        : 0;

    return typeof parsed?.refreshToken === "string" && expiresAt > nowMs()
      ? parsed.refreshToken
      : null;
  } catch {
    return null;
  }
};

const clearLegacySession = (): void => {
  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // localStorage bị chặn (private mode) — không có gì để xoá
  }
};

interface SessionResponse extends AuthClientSession {
  /** true khi `/api/auth/me` vừa rotate refresh token → SSR đã render bằng cookie cũ. */
  renewed?: boolean;
}

const requestSession = async (
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<SessionResponse> => {
  const { method = "POST", body } = options;

  const res = await fetch(`${AUTH_BASE}${path}`, {
    method,
    ...(body === undefined
      ? {}
      : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
    cache: "no-store",
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(data?.message ?? "Request failed, please try again!");
  }

  return data as SessionResponse;
};

export interface AuthContextValue {
  isLoaded: boolean;
  isSignedIn: boolean;
  user: AuthUser | null;
  /** Gia hạn access token bằng refresh token (dùng cho SessionRefresher). */
  refreshSession: () => Promise<AuthClientSession | null>;
  signIn: (input: LoginInput) => Promise<AuthClientSession>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const [session, setSession] = useState<AuthClientSession | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const sessionRef = useRef<AuthClientSession | null>(null);
  // Chặn nhiều request refresh chạy song song (provider + SessionRefresher)
  const refreshPromiseRef = useRef<Promise<AuthClientSession | null> | null>(
    null,
  );

  const applySession = useCallback((next: AuthClientSession | null): void => {
    sessionRef.current = next;
    setSession(next);
  }, []);

  /** Đổi refresh token (cookie httpOnly) lấy session mới; thất bại thì coi như đăng xuất. */
  const refreshSession =
    useCallback(async (): Promise<AuthClientSession | null> => {
      if (refreshPromiseRef.current) return refreshPromiseRef.current;

      const promise = (async () => {
        try {
          const next = await requestSession("/refresh");
          applySession({ user: next.user, expiresAt: next.expiresAt });
          return next;
        } catch {
          applySession(null);
          return null;
        } finally {
          refreshPromiseRef.current = null;
        }
      })();

      refreshPromiseRef.current = promise;

      return promise;
    }, [applySession]);

  // Nạp trạng thái đăng nhập từ cookie httpOnly khi mở trang
  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const me = await requestSession("/me", { method: "GET" });

        if (cancelled) return;

        applySession({ user: me.user, expiresAt: me.expiresAt });

        // `/me` vừa gia hạn token → Server Component đã render bằng cookie cũ
        if (me.renewed) router.refresh();
      } catch {
        // Chưa có cookie httpOnly: thử migrate phiên cũ trong localStorage
        // để admin đang đăng nhập không phải login lại.
        const legacyRefreshToken = readLegacyRefreshToken();

        if (legacyRefreshToken) {
          try {
            const next = await requestSession("/refresh", {
              body: { refreshToken: legacyRefreshToken },
            });

            if (!cancelled) {
              applySession({ user: next.user, expiresAt: next.expiresAt });
              router.refresh();
            }
          } catch {
            if (!cancelled) applySession(null);
          }
        } else if (!cancelled) {
          applySession(null);
        }
      } finally {
        clearLegacySession();
        if (!cancelled) setIsLoaded(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [applySession, router]);

  // Tự gia hạn trước khi access token hết hạn
  useEffect(() => {
    if (!session) return;

    const delay = Math.max(session.expiresAt - nowMs() - REFRESH_SKEW_MS, 0);

    const timer = setTimeout(() => {
      void refreshSession().then((next) => {
        if (next) router.refresh();
      });
    }, delay + 1_000);

    return () => clearTimeout(timer);
  }, [session, refreshSession, router]);

  const signIn = useCallback(
    async (input: LoginInput): Promise<AuthClientSession> => {
      // Route handler từ chối tài khoản không phải admin (403)
      const next = await requestSession("/login", { body: input });

      applySession({ user: next.user, expiresAt: next.expiresAt });

      return { user: next.user, expiresAt: next.expiresAt };
    },
    [applySession],
  );

  const signOut = useCallback(async (): Promise<void> => {
    applySession(null);
    clearLegacySession();

    try {
      // Xoá cookie dashboard + thu hồi refresh token phía server
      await fetch(`${AUTH_BASE}/logout`, {
        method: "POST",
        keepalive: true,
      });
    } catch {
      // Bỏ qua: UI đã đăng xuất
    }

    // Server Component đang cache theo cookie cũ → render lại với trạng thái mới
    router.refresh();
  }, [applySession, router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isLoaded,
      isSignedIn: Boolean(session),
      user: session?.user ?? null,
      refreshSession,
      signIn,
      signOut,
    }),
    [isLoaded, session, refreshSession, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }

  return context;
};
