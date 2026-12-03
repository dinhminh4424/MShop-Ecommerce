import { getBearerToken, verifyAccessToken } from "@repo/auth";
import type { UserRole } from "@repo/types";
import type { FastifyReply, FastifyRequest } from "fastify";

declare module "fastify" {
  interface FastifyRequest {
    userId?: string;
    role?: UserRole;
    userName?: string;
    username?: string;
    email?: string;
  }
}

export type SocialIdentity = {
  userId: string;
  role: UserRole;
  name: string;
  username: string;
  email: string;
};

/**
 * Lấy thông tin định danh từ access token (JWT do auth-service phát hành).
 * Tên hiển thị nằm sẵn trong payload nên không cần gọi auth-service.
 */
export const resolveIdentity = (
  request: FastifyRequest,
): SocialIdentity | null => {
  const payload = verifyAccessToken(
    getBearerToken(request.headers.authorization),
  );

  if (!payload) {
    return null;
  }

  return {
    userId: payload.sub,
    role: payload.role,
    name: payload.name || payload.username,
    username: payload.username,
    email: payload.email,
  };
};

const attachIdentity = (request: FastifyRequest, identity: SocialIdentity) => {
  request.userId = identity.userId;
  request.role = identity.role;
  request.userName = identity.name;
  request.username = identity.username;
  request.email = identity.email;
};

export const requireUser = async (
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> => {
  const identity = resolveIdentity(request);

  if (!identity) {
    return reply
      .status(401)
      .send({ message: "Bạn cần đăng nhập để tiếp tục!" });
  }

  attachIdentity(request, identity);
};

/**
 * Dùng cho endpoint công khai nhưng vẫn cá nhân hoá khi có token
 * (ví dụ feed cần biết bài nào mình đã like).
 */
export const optionalUser = async (request: FastifyRequest): Promise<void> => {
  const identity = resolveIdentity(request);

  if (identity) {
    attachIdentity(request, identity);
  }
};

/** Thông tin tối thiểu để dựng snapshot tác giả từ token. */
export const identityFromRequest = (
  request: FastifyRequest,
  userId: string,
): SocialIdentity => ({
  userId,
  role: request.role ?? "user",
  name: request.userName ?? "Thành viên",
  username: request.username ?? "",
  email: request.email ?? "",
});
