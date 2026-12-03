import { Follow, Profile } from "@repo/social-db";
import type { SocialProfileInput } from "@repo/types";
import type { FastifyInstance } from "fastify";
import { optionalUser, requireUser } from "../utils/auth.js";
import { emitNotification } from "../utils/broadcast.js";
import { toProfileDTO } from "../utils/dto.js";
import { ensureProfile } from "../utils/profile.js";

const MAX_SUGGESTIONS = 5;

type UserParams = { userId: string };

export const profileRoute = async (fastify: FastifyInstance) => {
  fastify.get("/health", async (_request, reply) => {
    return reply.send({
      status: "ok",
      service: "social-service",
      uptime: process.uptime(),
      timestamp: Date.now(),
    });
  });

  // Cập nhật hồ sơ hiển thị (storefront gọi mỗi lần mở /social)
  fastify.put(
    "/profiles/me",
    { preHandler: requireUser },
    async (request, reply) => {
      const body = (request.body ?? {}) as SocialProfileInput;
      const profile = await ensureProfile(request);

      if (typeof body.name === "string" && body.name.trim()) {
        profile.name = body.name.trim().slice(0, 80);
      }

      if (typeof body.username === "string") {
        profile.username = body.username.trim().slice(0, 50);
      }

      if (typeof body.image === "string") {
        profile.image = body.image.slice(0, 500);
      }

      if (typeof body.bio === "string") {
        profile.bio = body.bio.trim().slice(0, 200);
      }

      await profile.save();

      return reply.send(toProfileDTO(profile, profile.userId));
    },
  );

  // Hồ sơ của chính mình
  fastify.get(
    "/profiles/me",
    { preHandler: requireUser },
    async (request, reply) => {
      const profile = await ensureProfile(request);

      return reply.send(toProfileDTO(profile, request.userId ?? null));
    },
  );

  // Gợi ý theo dõi: người chưa được mình theo dõi, nhiều follower lên đầu
  fastify.get(
    "/profiles/suggested",
    { preHandler: requireUser },
    async (request, reply) => {
      const me = await ensureProfile(request);

      const follows = await Follow.find({ followerId: me.userId })
        .select("followingId")
        .lean();

      const excluded = [me.userId, ...follows.map((item) => item.followingId)];

      const profiles = await Profile.find({ userId: { $nin: excluded } })
        .sort({ followerCount: -1, createdAt: 1 })
        .limit(MAX_SUGGESTIONS);

      return reply.send(
        profiles.map((profile) => toProfileDTO(profile, me.userId, false)),
      );
    },
  );

  // Hồ sơ công khai + trạng thái theo dõi của người xem
  fastify.get(
    "/profiles/:userId",
    { preHandler: optionalUser },
    async (request, reply) => {
      const { userId } = request.params as UserParams;
      const profile = await Profile.findOne({ userId });

      if (!profile) {
        return reply
          .status(404)
          .send({ message: "Người dùng này chưa tham gia cộng đồng!" });
      }

      const viewerId = request.userId ?? null;

      const isFollowing =
        viewerId && viewerId !== userId
          ? Boolean(
              await Follow.exists({
                followerId: viewerId,
                followingId: userId,
              }),
            )
          : false;

      return reply.send(toProfileDTO(profile, viewerId, isFollowing));
    },
  );

  // Theo dõi một người
  fastify.post(
    "/profiles/:userId/follow",
    { preHandler: requireUser },
    async (request, reply) => {
      const { userId } = request.params as UserParams;

      if (userId === request.userId) {
        return reply
          .status(400)
          .send({ message: "Bạn không thể tự theo dõi chính mình!" });
      }

      const target = await Profile.findOne({ userId });

      if (!target) {
        return reply
          .status(404)
          .send({ message: "Không tìm thấy người dùng!" });
      }

      const me = await ensureProfile(request);
      const existing = await Follow.findOne({
        followerId: me.userId,
        followingId: userId,
      });

      if (!existing) {
        try {
          await Follow.create({
            followerId: me.userId,
            followingId: userId,
          });

          target.followerCount = (target.followerCount ?? 0) + 1;
          await target.save();

          me.followingCount = (me.followingCount ?? 0) + 1;
          await me.save();

          emitNotification(userId, {
            type: "follow",
            actorId: me.userId,
            actorName: me.name,
            actorImage: me.image,
            message: `${me.name} đã bắt đầu theo dõi bạn`,
            createdAt: new Date().toISOString(),
          });
        } catch (error) {
          // Hai request follow đồng thời: unique index chặn bản ghi thứ hai
          if ((error as { code?: number }).code !== 11000) {
            throw error;
          }
        }
      }

      return reply.send(toProfileDTO(target, me.userId, true));
    },
  );

  // Bỏ theo dõi
  fastify.delete(
    "/profiles/:userId/follow",
    { preHandler: requireUser },
    async (request, reply) => {
      const { userId } = request.params as UserParams;
      const me = await ensureProfile(request);

      const existing = await Follow.findOneAndDelete({
        followerId: me.userId,
        followingId: userId,
      });

      if (existing) {
        await Profile.updateOne(
          { userId, followerCount: { $gt: 0 } },
          { $inc: { followerCount: -1 } },
        );

        await Profile.updateOne(
          { userId: me.userId, followingCount: { $gt: 0 } },
          { $inc: { followingCount: -1 } },
        );
      }

      const target = await Profile.findOne({ userId });

      if (!target) {
        return reply
          .status(404)
          .send({ message: "Không tìm thấy người dùng!" });
      }

      return reply.send(toProfileDTO(target, me.userId, false));
    },
  );
};
