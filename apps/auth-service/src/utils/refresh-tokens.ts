import {
  REFRESH_TOKEN_TTL_SECONDS,
  createRefreshToken,
  hashRefreshToken,
} from "@repo/auth";
import { db, type RefreshToken } from "@repo/product-db";
import { randomUUID } from "node:crypto";

export interface IssuedRefreshToken {
  id: string;
  token: string;
  /** Unix timestamp (ms). */
  expiresAt: number;
}

export type RotateRefreshTokenResult =
  | { status: "ok"; userId: string; issued: IssuedRefreshToken }
  | { status: "invalid" | "expired" };

const findTokenRow = (token: string): Promise<RefreshToken | null> =>
  db.orm.public.RefreshToken.where((row) =>
    row.tokenHash.eq(hashRefreshToken(token)),
  ).first();

const revokeTokenRow = async (
  id: string,
  replacedById?: string,
): Promise<void> => {
  await db.orm.public.RefreshToken.where((row) => row.id.eq(id)).update({
    revokedAt: new Date().toISOString(),
    ...(replacedById ? { replacedById } : {}),
  });
};

/** Tạo refresh token mới và lưu hash vào DB. */
export const issueRefreshToken = async (
  userId: string,
  userAgent = "",
): Promise<IssuedRefreshToken> => {
  const id = randomUUID();
  const token = createRefreshToken();
  const expiresAt = Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000;

  await db.orm.public.RefreshToken.create({
    id,
    userId,
    tokenHash: hashRefreshToken(token),
    expiresAt: new Date(expiresAt).toISOString(),
    replacedById: null,
    revokedAt: null,
    userAgent: userAgent.slice(0, 255),
    createdAt: new Date().toISOString(),
  });

  return { id, token, expiresAt };
};

/**
 * Xoay vòng refresh token: token cũ bị thu hồi và thay bằng token mới.
 * Nếu dùng lại token đã thu hồi (có thể bị đánh cắp) → thu hồi toàn bộ
 * phiên của user để buộc đăng nhập lại trên mọi thiết bị.
 */
export const rotateRefreshToken = async (
  token: string,
  userAgent = "",
): Promise<RotateRefreshTokenResult> => {
  const row = await findTokenRow(token);

  if (!row) {
    return { status: "invalid" };
  }

  if (row.revokedAt) {
    await revokeAllRefreshTokens(row.userId);
    return { status: "invalid" };
  }

  if (new Date(row.expiresAt).getTime() <= Date.now()) {
    await revokeTokenRow(row.id);
    return { status: "expired" };
  }

  const issued = await issueRefreshToken(row.userId, userAgent);

  await revokeTokenRow(row.id, issued.id);

  return { status: "ok", userId: row.userId, issued };
};

/** Thu hồi 1 refresh token (dùng cho logout). */
export const revokeRefreshToken = async (token: string): Promise<void> => {
  const row = await findTokenRow(token);

  if (!row || row.revokedAt) return;

  await revokeTokenRow(row.id);
};

/** Thu hồi mọi refresh token còn hiệu lực của user (logout all / đổi mật khẩu). */
export const revokeAllRefreshTokens = async (userId: string): Promise<void> => {
  const rows = await db.orm.public.RefreshToken.where((row) =>
    row.userId.eq(userId),
  ).all();

  const now = new Date().toISOString();

  await Promise.all(
    rows
      .filter((row) => !row.revokedAt)
      .map((row) =>
        db.orm.public.RefreshToken.where((item) => item.id.eq(row.id)).update({
          revokedAt: now,
        }),
      ),
  );
};
