import { db } from "@repo/product-db";

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_RETENTION_DAYS = 7;
const DEFAULT_INTERVAL_MS = 60 * 60 * 1000;

const readPositiveNumber = (
  raw: string | undefined,
  fallback: number,
): number => {
  const value = Number(raw);

  return Number.isFinite(value) && value > 0 ? value : fallback;
};

/** Số ngày giữ lại token đã hết hạn / bị thu hồi trước khi xoá hẳn. */
export const REFRESH_TOKEN_RETENTION_DAYS = readPositiveNumber(
  process.env.REFRESH_TOKEN_RETENTION_DAYS,
  DEFAULT_RETENTION_DAYS,
);

export interface RefreshTokenCleanupResult {
  expired: number;
  revoked: number;
}

/**
 * Xoá refresh token đã hết hạn hoặc đã bị thu hồi quá thời gian giữ lại.
 *
 * Vẫn giữ lại một khoảng (mặc định 7 ngày) vì reuse detection cần đối chiếu
 * token cũ: nếu xoá ngay, token bị đánh cắp dùng lại sẽ chỉ trả "invalid"
 * (không phát hiện được việc thu hồi toàn bộ phiên).
 */
export const cleanupRefreshTokens = async (
  now = Date.now(),
): Promise<RefreshTokenCleanupResult> => {
  const cutoff = new Date(
    now - REFRESH_TOKEN_RETENTION_DAYS * DAY_MS,
  ).toISOString();

  const expired = await db.orm.public.RefreshToken.where((row) =>
    row.expiresAt.lt(cutoff),
  ).deleteAndCount();

  const revoked = await db.orm.public.RefreshToken.where((row) =>
    row.revokedAt.lt(cutoff),
  ).deleteAndCount();

  return { expired, revoked };
};

/**
 * Chạy dọn dẹp ngay khi service khởi động rồi lặp lại theo chu kỳ.
 * Trả về hàm stop để dùng khi tắt service / trong test.
 */
export const startRefreshTokenCleanupJob = (): (() => void) => {
  const intervalMs = readPositiveNumber(
    process.env.REFRESH_TOKEN_CLEANUP_INTERVAL_MS,
    DEFAULT_INTERVAL_MS,
  );

  let isRunning = false;

  const run = async (): Promise<void> => {
    // Bỏ qua nhịp mới nếu lần chạy trước chưa xong (DB chậm / nhiều dòng)
    if (isRunning) return;

    isRunning = true;

    try {
      const { expired, revoked } = await cleanupRefreshTokens();

      if (expired > 0 || revoked > 0) {
        console.log(
          `[refresh-token-cleanup] deleted ${expired} expired + ${revoked} revoked token(s) (retention ${REFRESH_TOKEN_RETENTION_DAYS}d)`,
        );
      }
    } catch (error) {
      console.error("[refresh-token-cleanup] failed:", error);
    } finally {
      isRunning = false;
    }
  };

  void run();

  const timer = setInterval(() => void run(), intervalMs);

  // Không giữ event loop sống chỉ vì job này
  timer.unref();

  return () => clearInterval(timer);
};
