"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import type { ConversationType } from "@repo/types";
import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { chatApi } from "@/lib/api";
import { fetchSocketToken } from "@/lib/socket-token";
import { SidebarMenuBadge } from "./ui/sidebar";

const CHAT_SERVICE_URL =
  process.env.NEXT_PUBLIC_CHAT_SERVICE_URL ?? "http://localhost:8004";

/**
 * Badge realtime hiển thị tổng số tin nhắn khách chưa được admin đọc.
 */
const InboxBadge = () => {
  const { isSignedIn } = useAuth();
  const [unread, setUnread] = useState(0);
  const countsRef = useRef<Record<string, number>>({});
  const eventAtRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!isSignedIn) return;

    let isActive = true;
    let hasConnected = false;

    const sync = (conversation: ConversationType, loadStartedAt?: number) => {
      // Event realtime đến sau khi fetch bắt đầu thì mới hơn dữ liệu fetch
      // → bỏ qua số cũ trong response, tránh badge bị lùi về giá trị cũ
      if (
        loadStartedAt !== undefined &&
        (eventAtRef.current[conversation._id] ?? 0) >= loadStartedAt
      ) {
        return;
      }

      if (conversation.adminUnread > 0) {
        countsRef.current[conversation._id] = conversation.adminUnread;
      } else {
        delete countsRef.current[conversation._id];
      }

      const total = Object.values(countsRef.current).reduce(
        (sum, value) => sum + value,
        0,
      );

      setUnread(total);
    };

    const load = async () => {
      const loadStartedAt = Date.now();

      try {
        const res = await fetch(`${chatApi}/conversations`);

        if (!res.ok) return;

        const conversations: ConversationType[] = await res.json();

        if (!isActive) return;

        conversations.forEach((conversation) =>
          sync(conversation, loadStartedAt),
        );
      } catch (error) {
        console.log("LOAD INBOX BADGE ERROR:", error);
      }
    };

    void load();

    const socket = io(CHAT_SERVICE_URL, {
      transports: ["websocket"],
      // Cookie httpOnly ecom_admin_token được gửi kèm handshake
      withCredentials: true,
      // Chờ có token từ `/api/auth/token` rồi mới connect (origin Amplify ≠ origin API)
      autoConnect: false,
    });

    void (async () => {
      const token = await fetchSocketToken();

      if (!isActive) return;

      socket.auth = token ? { token } : {};
      socket.connect();
    })();

    socket.on("connect", () => {
      // Reconnect có thể bỏ lỡ event trong lúc mất kết nối → đồng bộ lại
      if (hasConnected) void load();
      hasConnected = true;
    });

    socket.on("chat:conversation-updated", (conversation: ConversationType) => {
      if (!isActive) return;

      eventAtRef.current[conversation._id] = Date.now();
      sync(conversation);
    });

    return () => {
      isActive = false;
      socket.disconnect();
    };
  }, [isSignedIn]);

  if (unread === 0) return null;

  return <SidebarMenuBadge>{unread > 99 ? "99+" : unread}</SidebarMenuBadge>;
};

export default InboxBadge;
