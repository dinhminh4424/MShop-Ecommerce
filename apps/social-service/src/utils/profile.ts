import { Profile, type ProfileDocument } from "@repo/social-db";
import type { FastifyRequest } from "fastify";
import { identityFromRequest } from "./auth.js";

/**
 * Lấy profile mạng xã hội của người đang gọi.
 *
 * Profile được tạo lần đầu từ thông tin trong token (chưa có ảnh đại diện);
 * ảnh và bio sẽ được cập nhật qua `PUT /profiles/me` từ storefront.
 */
export const ensureProfile = async (
  request: FastifyRequest,
): Promise<ProfileDocument> => {
  const identity = identityFromRequest(request, request.userId ?? "");

  const existing = await Profile.findOne({ userId: identity.userId });

  if (existing) {
    return existing;
  }

  return Profile.create({
    userId: identity.userId,
    name: identity.name,
    username: identity.username,
  });
};
