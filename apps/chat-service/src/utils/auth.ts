import { getBearerToken, verifyAccessToken } from "@repo/auth";
import type { UserRole } from "@repo/types";
import type { FastifyReply, FastifyRequest } from "fastify";

declare module "fastify" {
  interface FastifyRequest {
    userId?: string;
    role?: UserRole;
  }
}

/**
 * Lấy thông tin định danh từ access token (JWT do auth-service phát hành).
 * Role admin nằm sẵn trong payload nên không cần gọi service khác.
 */
export const resolveIdentity = (request: FastifyRequest) => {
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
    email: payload.email,
  };
};

export const requireUser = async (
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> => {
  const identity = resolveIdentity(request);

  if (!identity) {
    return reply.status(401).send({ message: "YOU ARE NOT LOGGED IN!" });
  }

  request.userId = identity.userId;
  request.role = identity.role;
};

export const requireAdmin = async (
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> => {
  const identity = resolveIdentity(request);

  if (!identity) {
    return reply.status(401).send({ message: "YOU ARE NOT LOGGED IN!" });
  }

  if (identity.role !== "admin") {
    return reply.status(403).send({ message: "UNAUTHORIZED!" });
  }

  request.userId = identity.userId;
  request.role = identity.role;
};
