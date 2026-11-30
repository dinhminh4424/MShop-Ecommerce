"use client";

import type {
  AuthClientSession,
  AuthUser,
  LoginInput,
  RegisterInput,
} from "@repo/types";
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
 * Access token + refresh token nằm trong cookie httpOnly nên JS không đọc được
 * và không cần giữ token trong localStorage.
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
  signIn: (input: LoginInput) => Promise<AuthClientSession>;
  signUp: (input: RegisterInput) => Promise<AuthClientSession>;
  signOut: () => Promise<void>;
  /** Nạp lại user từ `/api/auth/me` (dùng sau khi cập nhật hồ sơ). */
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const [session, setSession] = useState<AuthClientSession | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const sessionRef = useRef<AuthClientSession | null>(null);
  // Chặn nhiều request refresh chạy song song (timer + signIn + me)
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
        // để người dùng đang đăng nhập không phải login lại.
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
      const next = await requestSession("/login", { body: input });

      applySession({ user: next.user, expiresAt: next.expiresAt });

      return { user: next.user, expiresAt: next.expiresAt };
    },
    [applySession],
  );

  const signUp = useCallback(
    async (input: RegisterInput): Promise<AuthClientSession> => {
      const next = await requestSession("/register", { body: input });

      applySession({ user: next.user, expiresAt: next.expiresAt });

      return { user: next.user, expiresAt: next.expiresAt };
    },
    [applySession],
  );

  const signOut = useCallback(async (): Promise<void> => {
    applySession(null);
    clearLegacySession();

    try {
      // Xoá cookie + thu hồi refresh token phía server
      await fetch(`${AUTH_BASE}/logout`, {
        method: "POST",
        keepalive: true,
      });
    } catch {
      // Bỏ qua: UI đã đăng xuất, cookie sẽ được xoá ở lần logout sau
    }

    // Server Component đang cache theo cookie cũ → render lại với trạng thái mới
    router.refresh();
  }, [applySession, router]);

  /** Đồng bộ lại user sau khi sửa hồ sơ (tên, ảnh) ở trang tài khoản. */
  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const me = await requestSession("/me", { method: "GET" });

      applySession({ user: me.user, expiresAt: me.expiresAt });

      // `/me` vừa gia hạn token → Server Component đã render bằng cookie cũ
      if (me.renewed) router.refresh();

      return me.user;
    } catch {
      // Lỗi tạm thời: giữ nguyên session hiện tại thay vì đăng xuất user
      return null;
    }
  }, [applySession, router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isLoaded,
      isSignedIn: Boolean(session),
      user: session?.user ?? null,
      signIn,
      signUp,
      signOut,
      refreshUser,
    }),
    [isLoaded, session, signIn, signUp, signOut, refreshUser],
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
