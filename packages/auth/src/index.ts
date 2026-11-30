import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

export type UserRole = "user" | "admin";

/**
 * Payload được nhúng trong access token (JWT HS256).
 * Các service backend chỉ cần verify token là biết user id + role,
 * không phải gọi lại auth-service.
 */
export interface AuthTokenPayload {
  sub: string;
  email: string;
  username: string;
  name: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export interface SignAccessTokenInput {
  userId: string;
  email: string;
  username: string;
  name: string;
  role: UserRole;
}

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 15; // 15 phút — access token ngắn hạn, gia hạn bằng refresh token
export const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 ngày

/**
 * Refresh token là chuỗi random opaque (không phải JWT): DB chỉ lưu hash
 * SHA-256 nên nếu lộ DB cũng không dùng lại được token gốc.
 */
export const createRefreshToken = (): string =>
  randomBytes(32).toString("base64url");

export const hashRefreshToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

const encodeBase64Url = (value: string): string =>
  Buffer.from(value, "utf8").toString("base64url");

const decodeBase64Url = (value: string): string =>
  Buffer.from(value, "base64url").toString("utf8");

const getSecret = (): string => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }

  return secret;
};

const sign = (data: string): string =>
  createHmac("sha256", getSecret()).update(data).digest("base64url");

const isUserRole = (value: unknown): value is UserRole =>
  value === "user" || value === "admin";

/**
 * Tạo JWT HS256. Không dùng thư viện ngoài để tránh thêm dependency
 * vào toàn bộ monorepo; thuật toán HS256 chỉ là HMAC-SHA256 trên
 * `header.payload`.
 */
export const signAccessToken = (
  input: SignAccessTokenInput,
  expiresInSeconds: number = ACCESS_TOKEN_TTL_SECONDS,
): string => {
  const issuedAt = Math.floor(Date.now() / 1000);

  const header = encodeBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = encodeBase64Url(
    JSON.stringify({
      sub: input.userId,
      email: input.email,
      username: input.username,
      name: input.name,
      role: input.role,
      iat: issuedAt,
      exp: issuedAt + expiresInSeconds,
    }),
  );

  const signature = sign(`${header}.${payload}`);

  return `${header}.${payload}.${signature}`;
};

/**
 * Verify token và trả payload, hoặc null nếu token sai/hết hạn.
 * Không throw để middleware có thể xử lý thống nhất thành 401.
 */
export const verifyAccessToken = (
  token: string | null | undefined,
): AuthTokenPayload | null => {
  if (!token) return null;

  const parts = token.split(".");

  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;

  if (!header || !payload || !signature) return null;

  const expected = Buffer.from(sign(`${header}.${payload}`), "utf8");
  const received = Buffer.from(signature, "utf8");

  if (expected.length !== received.length) return null;
  if (!timingSafeEqual(expected, received)) return null;

  try {
    const claims: unknown = JSON.parse(decodeBase64Url(payload));

    if (typeof claims !== "object" || claims === null) return null;

    const { sub, email, username, name, role, iat, exp } = claims as Record<
      string,
      unknown
    >;

    const isValid =
      typeof sub === "string" &&
      sub.length > 0 &&
      typeof email === "string" &&
      typeof username === "string" &&
      typeof name === "string" &&
      isUserRole(role) &&
      typeof iat === "number" &&
      typeof exp === "number";

    if (!isValid) return null;

    if (exp * 1000 <= Date.now()) return null;

    return {
      sub,
      email,
      username,
      name,
      role,
      iat,
      exp,
    };
  } catch {
    return null;
  }
};

/** Tách token từ header `Authorization: Bearer <token>`. */
export const getBearerToken = (
  authorizationHeader: string | null | undefined,
): string | null => {
  if (!authorizationHeader) return null;

  const [scheme, value] = authorizationHeader.split(" ");

  if (!scheme || !value) return null;
  if (scheme.toLowerCase() !== "bearer") return null;

  return value.trim() || null;
};

/** Tên hiển thị fallback khi user chưa cập nhật họ tên. */
export const getDisplayName = (payload: AuthTokenPayload): string =>
  payload.name.trim() || payload.username || payload.email || "Anonymous";
