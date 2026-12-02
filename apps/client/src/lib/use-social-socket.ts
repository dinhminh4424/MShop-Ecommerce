"use client";

import { fetchSocketToken } from "@/lib/socket-token";
import type {
  DmMessageType,
  SocialClientEvents,
  SocialNotificationType,
  SocialServerEvents,
} from "@repo/types";
import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";

export type SocialSocket = Socket<SocialServerEvents, SocialClientEvents>;

const SOCIAL_SERVICE_URL =
  process.env.NEXT_PUBLIC_SOCIAL_SERVICE_URL ?? "http://localhost:8005";

type UseSocialSocketOptions = {
  enabled: boolean;
  onNotification?: (notification: SocialNotificationType) => void;
  onDmMessage?: (message: DmMessageType) => void;
};

/**
 * Kết nối socket tới social-service.
 *
 * Handler được giữ trong ref để đổi callback không làm socket reconnect;
 * token lấy qua `/api/auth/token` cùng site (cookie httpOnly không gửi được
 * khi service ở origin khác).
 */
export const useSocialSocket = ({
  enabled,
  onNotification,
  onDmMessage,
}: UseSocialSocketOptions) => {
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<SocialSocket | null>(null);
  const notificationHandler = useRef(onNotification);
  const messageHandler = useRef(onDmMessage);

  useEffect(() => {
    notificationHandler.current = onNotification;
    messageHandler.current = onDmMessage;
  }, [onNotification, onDmMessage]);

  useEffect(() => {
    if (!enabled) return;

    let socket: SocialSocket | null = null;
    let cancelled = false;

    const connect = async () => {
      const token = await fetchSocketToken();

      if (cancelled) return;

      socket = io(SOCIAL_SERVICE_URL, {
        transports: ["websocket"],
        withCredentials: true,
        auth: token ? { token } : {},
      });

      socketRef.current = socket;

      socket.on("connect", () => setIsConnected(true));
      socket.on("disconnect", () => setIsConnected(false));
      socket.on("connect_error", () => setIsConnected(false));
      socket.on("social:notification", (notification) =>
        notificationHandler.current?.(notification),
      );
      socket.on("social:dm-message", (message) =>
        messageHandler.current?.(message),
      );
    };

    void connect();

    return () => {
      cancelled = true;
      socket?.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    };
  }, [enabled]);

  return { socketRef, isConnected };
};
