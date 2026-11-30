import { verifyAccessToken } from "@repo/auth";
import type { ChatClientEvents, ChatServerEvents } from "@repo/types";
import { Conversation } from "@repo/chat-db";
import type { FastifyInstance } from "fastify";
import { Server, type Socket } from "socket.io";
import {
  ADMINS_ROOM,
  getConversationRoom,
  getUserRoom,
  setSocketServer,
} from "./utils/broadcast.js";
import { ALLOWED_ORIGINS } from "./utils/origins.js";

// Cookie httpOnly do Next route handler set — storefront và admin dùng chung
// một cookie, quyền admin được kiểm tra qua role trong token.
const AUTH_COOKIE_NAMES = ["ecom_token"];

type SocketData = {
  userId: string;
  role: "user" | "admin";
};

const parseCookieHeader = (header?: string): Record<string, string> => {
  if (!header) return {};

  return header.split(";").reduce<Record<string, string>>((acc, part) => {
    const separator = part.indexOf("=");

    if (separator === -1) return acc;

    const name = part.slice(0, separator).trim();
    const rawValue = part.slice(separator + 1).trim();

    try {
      acc[name] = decodeURIComponent(rawValue);
    } catch {
      acc[name] = rawValue;
    }

    return acc;
  }, {});
};

/**
 * Ưu tiên token gửi qua handshake auth (client cũ), sau đó lấy từ cookie
 * httpOnly — browser tự gửi kèm khi `withCredentials: true`.
 */
const resolveHandshakeToken = (socket: Socket): string | null => {
  const handshakeToken = socket.handshake.auth?.token;

  if (typeof handshakeToken === "string" && handshakeToken) {
    return handshakeToken;
  }

  const cookies = parseCookieHeader(socket.handshake.headers.cookie);

  for (const name of AUTH_COOKIE_NAMES) {
    const value = cookies[name];

    if (value) {
      return value;
    }
  }

  return null;
};

export const initSocketServer = (fastify: FastifyInstance) => {
  const io = new Server<ChatClientEvents, ChatServerEvents>(fastify.server, {
    cors: {
      origin: ALLOWED_ORIGINS,
      credentials: true,
    },
  });

  setSocketServer(io);

  // Xác thực access token (JWT) ngay khi bắt tay
  io.use(async (socket, next) => {
    try {
      const token = resolveHandshakeToken(socket);

      if (!token) {
        return next(new Error("UNAUTHORIZED"));
      }

      const payload = verifyAccessToken(token);

      if (!payload) {
        return next(new Error("UNAUTHORIZED"));
      }

      const data: SocketData = {
        userId: payload.sub,
        role: payload.role,
      };

      socket.data = data;

      next();
    } catch (error) {
      console.log("SOCKET AUTH ERROR:", error);
      next(new Error("UNAUTHORIZED"));
    }
  });

  io.on("connection", (socket) => {
    const { userId, role } = socket.data as SocketData;

    socket.join(getUserRoom(userId));

    if (role === "admin") {
      socket.join(ADMINS_ROOM);
    }

    // Admin join phòng hội thoại đang mở để nhận tin nhắn realtime
    socket.on("chat:join", async (conversationId, ack) => {
      try {
        const conversation = await Conversation.findById(conversationId).lean();

        if (!conversation) {
          return ack?.({ ok: false, error: "CONVERSATION_NOT_FOUND" });
        }

        if (role !== "admin" && conversation.userId !== userId) {
          return ack?.({ ok: false, error: "FORBIDDEN" });
        }

        await socket.join(getConversationRoom(conversationId));

        ack?.({ ok: true });
      } catch (error) {
        console.log("SOCKET JOIN ERROR:", error);
        ack?.({ ok: false, error: "JOIN_FAILED" });
      }
    });
  });

  return io;
};
