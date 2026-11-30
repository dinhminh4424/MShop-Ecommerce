import type { ChatAttachmentType } from "@repo/types";
import type { FastifyInstance } from "fastify";
import { Conversation, Message } from "@repo/chat-db";
import { requireAdmin, requireUser } from "../utils/auth.js";
import { emitConversation } from "../utils/broadcast.js";
import { toConversationDTO, toMessageDTO } from "../utils/dto.js";
import { ChatError, createMessage } from "../utils/message.js";

type ConversationParams = { id: string };

export const conversationRoute = async (fastify: FastifyInstance) => {
  fastify.get("/health", async (_request, reply) => {
    return reply.send({
      status: "ok",
      service: "chat-service",
      uptime: process.uptime(),
      timestamp: Date.now(),
    });
  });

  // ADMIN: danh sách hội thoại, mới nhất lên đầu
  fastify.get(
    "/conversations",
    { preHandler: requireAdmin },
    async (_request, reply) => {
      const conversations = await Conversation.find()
        .sort({ lastMessageAt: -1 })
        .limit(100);

      return reply.send(conversations.map(toConversationDTO));
    },
  );

  // USER: lấy hoặc tạo hội thoại của chính mình kèm thông tin profile mới nhất
  fastify.post(
    "/conversations/me",
    { preHandler: requireUser },
    async (request, reply) => {
      const body = (request.body ?? {}) as {
        name?: string;
        email?: string;
        image?: string;
      };

      const userName = body.name?.trim() || "Customer";

      const conversation = await Conversation.findOneAndUpdate(
        { userId: request.userId },
        {
          $set: {
            userName,
            userEmail: body.email ?? "",
            userImage: body.image ?? "",
          },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );

      return reply.send(toConversationDTO(conversation));
    },
  );

  // USER: tin nhắn của hội thoại mình sở hữu / ADMIN: mọi hội thoại
  fastify.get(
    "/conversations/:id/messages",
    { preHandler: requireUser },
    async (request, reply) => {
      const { id } = request.params as ConversationParams;

      const conversation = await Conversation.findById(id);

      if (!conversation) {
        return reply.status(404).send({ message: "Conversation not found" });
      }

      if (request.role !== "admin" && conversation.userId !== request.userId) {
        return reply.status(403).send({ message: "FORBIDDEN" });
      }

      const messages = await Message.find({ conversationId: conversation._id })
        .sort({ createdAt: 1 })
        .limit(300);

      return reply.send(messages.map(toMessageDTO));
    },
  );

  // Gửi tin nhắn (cả user và admin)
  fastify.post(
    "/conversations/:id/messages",
    { preHandler: requireUser },
    async (request, reply) => {
      const { id } = request.params as ConversationParams;
      const { content, attachments } = (request.body ?? {}) as {
        content?: string;
        attachments?: ChatAttachmentType[];
      };

      const conversation = await Conversation.findById(id);

      if (!conversation) {
        return reply.status(404).send({ message: "Conversation not found" });
      }

      if (request.role !== "admin" && conversation.userId !== request.userId) {
        return reply.status(403).send({ message: "FORBIDDEN" });
      }

      try {
        const result = await createMessage({
          conversation,
          senderRole: request.role ?? "user",
          senderId: request.userId ?? "",
          content: content ?? "",
          attachments: attachments ?? [],
        });

        return reply.status(201).send(result.message);
      } catch (error) {
        if (error instanceof ChatError) {
          return reply
            .status(error.statusCode)
            .send({ message: error.message });
        }

        throw error;
      }
    },
  );

  // Đánh dấu đã đọc phía đang gọi (user hoặc admin)
  fastify.post(
    "/conversations/:id/read",
    { preHandler: requireUser },
    async (request, reply) => {
      const { id } = request.params as ConversationParams;

      const conversation = await Conversation.findById(id);

      if (!conversation) {
        return reply.status(404).send({ message: "Conversation not found" });
      }

      if (request.role !== "admin" && conversation.userId !== request.userId) {
        return reply.status(403).send({ message: "FORBIDDEN" });
      }

      if (request.role === "admin") {
        conversation.adminUnread = 0;
      } else {
        conversation.userUnread = 0;
      }

      await conversation.save();

      const conversationDTO = toConversationDTO(conversation);

      emitConversation(conversationDTO);

      return reply.send(conversationDTO);
    },
  );
};
