import type {
  ChatClientEvents,
  ChatMessageType,
  ChatServerEvents,
  ConversationType,
} from "@repo/types";
import type { Server } from "socket.io";

export const ADMINS_ROOM = "admins";

let io: Server<ChatClientEvents, ChatServerEvents> | null = null;

export const setSocketServer = (
  server: Server<ChatClientEvents, ChatServerEvents>,
) => {
  io = server;
};

export const getUserRoom = (userId: string) => `user:${userId}`;

export const getConversationRoom = (conversationId: string) =>
  `conversation:${conversationId}`;

/**
 * Gửi tin nhắn mới tới phòng riêng của user và tới admin đang mở hội thoại.
 * Danh sách hội thoại của admin được cập nhật qua `chat:conversation-updated`.
 */
export const emitMessage = (
  message: ChatMessageType,
  conversation: ConversationType,
) => {
  if (!io) return;

  io.to(getUserRoom(conversation.userId)).emit("chat:message", message);
  io.to(getConversationRoom(conversation._id)).emit("chat:message", message);
  io.to(ADMINS_ROOM).emit("chat:conversation-updated", conversation);
};

export const emitConversation = (conversation: ConversationType) => {
  if (!io) return;

  io.to(getUserRoom(conversation.userId)).emit(
    "chat:conversation-updated",
    conversation,
  );
  io.to(ADMINS_ROOM).emit("chat:conversation-updated", conversation);
};
