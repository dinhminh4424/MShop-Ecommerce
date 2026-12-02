import { DmMessage, DmThread, Profile } from "@repo/social-db";
import type { FastifyInstance } from "fastify";
import { requireUser } from "../utils/auth.js";
import { emitDmMessage, emitNotification } from "../utils/broadcast.js";
import { toMessageDTO, toThreadDTO } from "../utils/dto.js";
import { ensureProfile } from "../utils/profile.js";

const MAX_THREADS = 50;
const MAX_MESSAGES = 200;
const MAX_MESSAGE_LENGTH = 2000;

type IdParams = { id: string };

/** Key ổn định cho cặp user, không phụ thuộc ai mở thread trước. */
const threadKey = (a: string, b: string) => [a, b].sort().join("_");

/**
 * Đưa thông tin hiển thị mới nhất (tên/ảnh) vào thread đã có,
 * để danh sách hội thoại không bị "đóng băng" ảnh đại diện cũ.
 */
const refreshParticipant = (
  thread: Awaited<ReturnType<typeof DmThread.findOne>>,
  profile: { userId: string; name: string; image: string },
) => {
  if (!thread) return false;

  const participant = thread.participants.find(
    (item) => item.userId === profile.userId,
  );

  if (!participant) return false;

  if (
    participant.name === profile.name &&
    participant.image === profile.image
  ) {
    return false;
  }

  participant.name = profile.name;
  participant.image = profile.image;

  return true;
};

export const dmRoute = async (fastify: FastifyInstance) => {
  // Danh sách hội thoại của tôi, mới nhất lên đầu
  fastify.get(
    "/dm/threads",
    { preHandler: requireUser },
    async (request, reply) => {
      const me = request.userId ?? "";

      const threads = await DmThread.find({ "participants.userId": me })
        .sort({ lastMessageAt: -1 })
        .limit(MAX_THREADS);

      return reply.send(threads.map((thread) => toThreadDTO(thread, me)));
    },
  );

  // Mở (hoặc tạo) hội thoại với một người
  fastify.post(
    "/dm/threads",
    { preHandler: requireUser },
    async (request, reply) => {
      const body = (request.body ?? {}) as { userId?: unknown };
      const targetId = typeof body.userId === "string" ? body.userId : "";
      const me = await ensureProfile(request);

      if (!targetId || targetId === me.userId) {
        return reply
          .status(400)
          .send({ message: "Người nhận tin nhắn không hợp lệ!" });
      }

      const target = await Profile.findOne({ userId: targetId });

      if (!target) {
        return reply
          .status(404)
          .send({ message: "Người dùng này chưa tham gia cộng đồng!" });
      }

      const key = threadKey(me.userId, target.userId);
      let thread = await DmThread.findOne({ key });

      if (!thread) {
        try {
          thread = await DmThread.create({
            key,
            participants: [
              { userId: me.userId, name: me.name, image: me.image },
              {
                userId: target.userId,
                name: target.name,
                image: target.image,
              },
            ],
            unread: {},
          });
        } catch (error) {
          // Hai người mở hội thoại cùng lúc: unique key chặn bản thứ hai
          if ((error as { code?: number }).code !== 11000) {
            throw error;
          }

          thread = await DmThread.findOne({ key });
        }
      }

      if (!thread) {
        return reply
          .status(500)
          .send({ message: "Không thể tạo hội thoại, vui lòng thử lại!" });
      }

      const changedMe = refreshParticipant(thread, {
        userId: me.userId,
        name: me.name,
        image: me.image,
      });
      const changedTarget = refreshParticipant(thread, {
        userId: target.userId,
        name: target.name,
        image: target.image,
      });

      if (changedMe || changedTarget) {
        await thread.save();
      }

      return reply.send(toThreadDTO(thread, me.userId));
    },
  );

  // Tin nhắn trong hội thoại (chỉ participant mới xem được)
  fastify.get(
    "/dm/threads/:id/messages",
    { preHandler: requireUser },
    async (request, reply) => {
      const { id } = request.params as IdParams;
      const me = request.userId ?? "";

      const thread = await DmThread.findById(id);

      if (!thread) {
        return reply
          .status(404)
          .send({ message: "Không tìm thấy hội thoại!" });
      }

      if (!thread.participants.some((item) => item.userId === me)) {
        return reply
          .status(403)
          .send({ message: "Bạn không thuộc hội thoại này!" });
      }

      const messages = await DmMessage.find({ threadId: id })
        .sort({ createdAt: 1 })
        .limit(MAX_MESSAGES)
        .lean();

      return reply.send(messages.map(toMessageDTO));
    },
  );

  // Gửi tin nhắn
  fastify.post(
    "/dm/threads/:id/messages",
    { preHandler: requireUser },
    async (request, reply) => {
      const { id } = request.params as IdParams;
      const body = (request.body ?? {}) as { content?: unknown };
      const content =
        typeof body.content === "string"
          ? body.content.trim().slice(0, MAX_MESSAGE_LENGTH)
          : "";
      const me = await ensureProfile(request);

      if (!content) {
        return reply
          .status(400)
          .send({ message: "Nội dung tin nhắn không được để trống!" });
      }

      const thread = await DmThread.findById(id);

      if (!thread) {
        return reply
          .status(404)
          .send({ message: "Không tìm thấy hội thoại!" });
      }

      if (!thread.participants.some((item) => item.userId === me.userId)) {
        return reply
          .status(403)
          .send({ message: "Bạn không thuộc hội thoại này!" });
      }

      const message = await DmMessage.create({
        threadId: id,
        senderId: me.userId,
        senderName: me.name,
        senderImage: me.image,
        content,
      });

      const recipientIds = thread.participants
        .filter((item) => item.userId !== me.userId)
        .map((item) => item.userId);

      thread.lastMessage = content.slice(0, 140);
      thread.lastMessageAt = new Date();
      thread.lastSenderId = me.userId;

      recipientIds.forEach((userId) => {
        thread.unread?.set(userId, (thread.unread?.get(userId) ?? 0) + 1);
      });

      await thread.save();

      const messageDTO = toMessageDTO(message);

      emitDmMessage(
        messageDTO,
        thread.participants.map((item) => item.userId),
      );

      recipientIds.forEach((userId) => {
        emitNotification(userId, {
          type: "dm",
          actorId: me.userId,
          actorName: me.name,
          actorImage: me.image,
          message: `${me.name} đã nhắn tin cho bạn`,
          threadId: id,
          createdAt: new Date().toISOString(),
        });
      });

      return reply.status(201).send(messageDTO);
    },
  );

  // Đánh dấu đã đọc toàn bộ tin nhắn trong hội thoại
  fastify.post(
    "/dm/threads/:id/read",
    { preHandler: requireUser },
    async (request, reply) => {
      const { id } = request.params as IdParams;
      const me = request.userId ?? "";

      const thread = await DmThread.findById(id);

      if (!thread) {
        return reply
          .status(404)
          .send({ message: "Không tìm thấy hội thoại!" });
      }

      if (!thread.participants.some((item) => item.userId === me)) {
        return reply
          .status(403)
          .send({ message: "Bạn không thuộc hội thoại này!" });
      }

      thread.unread?.set(me, 0);
      await thread.save();

      return reply.send(toThreadDTO(thread, me));
    },
  );
};
