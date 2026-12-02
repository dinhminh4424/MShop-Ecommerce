import type {
  DmMessageType,
  SocialClientEvents,
  SocialNotificationType,
  SocialServerEvents,
} from "@repo/types";
import type { Server } from "socket.io";

let io: Server<SocialClientEvents, SocialServerEvents> | null = null;

export const setSocketServer = (
  server: Server<SocialClientEvents, SocialServerEvents>,
) => {
  io = server;
};

export const getUserRoom = (userId: string) => `user:${userId}`;

export const getThreadRoom = (threadId: string) => `dm:${threadId}`;

/** Thông báo realtime (like/comment/follow/dm) — không lưu DB. */
export const emitNotification = (
  userId: string,
  notification: SocialNotificationType,
) => {
  if (!io) return;

  io.to(getUserRoom(userId)).emit("social:notification", notification);
};

/**
 * Tin nhắn riêng được đẩy tới phòng của thread (người đang mở khung chat)
 * và phòng riêng của từng participant (để danh sách hội thoại cập nhật).
 */
export const emitDmMessage = (
  message: DmMessageType,
  participantIds: string[],
) => {
  if (!io) return;

  io.to(getThreadRoom(message.threadId)).emit("social:dm-message", message);

  participantIds.forEach((userId) => {
    io?.to(getUserRoom(userId)).emit("social:dm-message", message);
  });
};
