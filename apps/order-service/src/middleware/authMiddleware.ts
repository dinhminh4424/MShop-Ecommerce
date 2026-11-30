import { getBearerToken, verifyAccessToken } from "@repo/auth";
import type { UserRole } from "@repo/types";
import type { FastifyReply, FastifyRequest } from "fastify";

declare module "fastify" {
  interface FastifyRequest {
    userId?: string;
    role?: UserRole;
  }
}

const resolvePayload = (request: FastifyRequest) =>
  verifyAccessToken(getBearerToken(request.headers.authorization));

export const shouldBeUser = async (
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> => {
  const payload = resolvePayload(request);

  if (!payload) {
    return reply.status(401).send({
      message: "YOU ARE NOT LOGGED IN!",
    });
  }

  request.userId = payload.sub;
  request.role = payload.role;
};

export const shouldBeAdmin = async (
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> => {
  const payload = resolvePayload(request);

  if (!payload) {
    return reply.status(401).send({
      message: "YOU ARE NOT LOGGED IN!",
    });
  }

  if (payload.role !== "admin") {
    return reply.status(403).send({
      message: "UNAUTHORIZED!",
    });
  }

  request.userId = payload.sub;
  request.role = payload.role;
};
