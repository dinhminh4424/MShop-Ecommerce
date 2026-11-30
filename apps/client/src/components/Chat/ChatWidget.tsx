"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { chatApi } from "@/lib/api";
import type {
  ChatAttachmentType,
  ChatClientEvents,
  ChatMessageType,
  ChatServerEvents,
  ConversationType,
} from "@repo/types";
import {
  FileText,
  LoaderCircle,
  MessageCircle,
  Paperclip,
  Send,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { io, type Socket } from "socket.io-client";

import { fetchSocketToken } from "@/lib/socket-token";

const CHAT_SERVICE_URL =
  process.env.NEXT_PUBLIC_CHAT_SERVICE_URL ?? "http://localhost:8004";

const MAX_ATTACHMENTS = 3;

type ChatSocket = Socket<ChatServerEvents, ChatClientEvents>;

const formatTime = (value: string) =>
  new Date(value).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

const resolveMediaUrl = (url: string) =>
  url.startsWith("http") ? url : `${CHAT_SERVICE_URL}${url}`;

const formatSize = (bytes: number) => {
  if (!bytes) return "";

  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const AttachmentBubble = ({
  attachment,
  isOwn,
}: {
  attachment: ChatAttachmentType;
  isOwn: boolean;
}) => {
  const url = resolveMediaUrl(attachment.url);

  if (attachment.type === "image") {
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="block max-w-full"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={attachment.name || "Attached image"}
          className="max-h-48 w-auto max-w-full rounded-md object-cover"
        />
      </a>
    );
  }

  if (attachment.type === "video") {
    return (
      <video
        src={url}
        controls
        className="max-h-56 w-full max-w-full rounded-md bg-black"
      />
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-xs underline underline-offset-2 ${
        isOwn ? "bg-white/10 text-white" : "bg-gray-50 text-gray-700"
      }`}
    >
      <FileText className="h-4 w-4 shrink-0" />
      <span className="max-w-[180px] truncate">
        {attachment.name || "Attachment"}
      </span>
      {attachment.size > 0 && (
        <span className="shrink-0 opacity-70">
          {formatSize(attachment.size)}
        </span>
      )}
    </a>
  );
};

const ChatWidget = () => {
  const { isLoaded, isSignedIn, user } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [conversation, setConversation] = useState<ConversationType | null>(
    null,
  );
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [text, setText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingAttachments, setPendingAttachments] = useState<
    ChatAttachmentType[]
  >([]);
  const [isUploading, setIsUploading] = useState(false);

  const socketRef = useRef<ChatSocket | null>(null);
  const conversationRef = useRef<ConversationType | null>(null);
  const isOpenRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  const authorizedFetch = useCallback(
    async (path: string, init?: RequestInit) => {
      // Proxy cùng site tự gắn access token từ cookie httpOnly
      const res = await fetch(`${chatApi}${path}`, {
        ...init,
        headers: {
          // Chỉ set JSON khi có body, nếu không Fastify trả FST_ERR_CTP_EMPTY_JSON_BODY
          ...(init?.body ? { "Content-Type": "application/json" } : {}),
          ...(init?.headers ?? {}),
        },
      });

      if (!res.ok) {
        throw new Error(`REQUEST_FAILED_${res.status}`);
      }

      return res;
    },
    [],
  );

  const markAsRead = useCallback(
    async (conversationId: string) => {
      try {
        await authorizedFetch(`/conversations/${conversationId}/read`, {
          method: "POST",
        });

        // Đồng bộ ngay trên UI, phòng trường hợp socket chưa kịp kết nối
        if (conversationRef.current?._id === conversationId) {
          conversationRef.current = {
            ...conversationRef.current,
            userUnread: 0,
          };
          setConversation(conversationRef.current);
        }
      } catch (readError) {
        console.log("MARK AS READ ERROR:", readError);
      }
    },
    [authorizedFetch],
  );

  // Kết nối socket realtime; token lấy qua `/api/auth/token` cùng site nên vẫn
  // xác thực được khi chat-service ở origin khác (cookie httpOnly không được gửi kèm)
  useEffect(() => {
    if (!isSignedIn) return;

    let socket: ChatSocket | null = null;
    let cancelled = false;

    const connect = async () => {
      const token = await fetchSocketToken();

      if (cancelled) return;

      socket = io(CHAT_SERVICE_URL, {
        transports: ["websocket"],
        withCredentials: true,
        auth: token ? { token } : {},
      });

      socketRef.current = socket;

      socket.on("connect", () => setIsConnected(true));
      socket.on("disconnect", () => setIsConnected(false));
      socket.on("connect_error", () => setIsConnected(false));

      socket.on("chat:message", (message) => {
        if (message.conversationId !== conversationRef.current?._id) return;

        setMessages((prev) =>
          prev.some((item) => item._id === message._id)
            ? prev
            : [...prev, message],
        );

        if (message.senderRole === "admin" && isOpenRef.current) {
          void markAsRead(message.conversationId);
        }
      });

      socket.on("chat:conversation-updated", (updated) => {
        if (updated._id !== conversationRef.current?._id) return;

        conversationRef.current = updated;
        setConversation(updated);
      });
    };

    void connect();

    return () => {
      cancelled = true;
      socket?.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    };
  }, [isSignedIn, markAsRead]);

  // Đổi tài khoản thì xoá hội thoại cũ để tránh lộ tin nhắn của user trước
  useEffect(() => {
    conversationRef.current = null;
    setConversation(null);
    setMessages([]);
    setText("");
    setError(null);
    setPendingAttachments([]);
  }, [user?.id]);

  const loadConversation = useCallback(async () => {
    if (!user) return;

    setIsLoading(true);
    setError(null);

    try {
      const res = await authorizedFetch("/conversations/me", {
        method: "POST",
        body: JSON.stringify({
          name:
            [user.firstName, user.lastName].filter(Boolean).join(" ") ||
            user.username ||
            "Customer",
          email: user.email,
          image: user.imageUrl ?? "",
        }),
      });

      const current: ConversationType = await res.json();

      conversationRef.current = current;
      setConversation(current);

      const historyRes = await authorizedFetch(
        `/conversations/${current._id}/messages`,
      );
      const history: ChatMessageType[] = await historyRes.json();

      setMessages(history);

      socketRef.current?.emit("chat:join", current._id);

      // Mở khung chat nghĩa là đã đọc hết tin của admin
      await markAsRead(current._id);
    } catch (loadError) {
      console.log("LOAD CHAT ERROR:", loadError);
      setError("Unable to load your conversation. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [authorizedFetch, user, markAsRead]);

  useEffect(() => {
    if (!isOpen || !isSignedIn || !user || conversationRef.current) return;

    void loadConversation();
  }, [isOpen, isSignedIn, user, loadConversation]);

  useEffect(() => {
    if (!isOpen) return;

    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  const uploadFile = useCallback(async (file: File) => {
    // Không set Content-Type để browser tự thêm boundary của multipart
    const form = new FormData();
    form.append("file", file);

    const res = await fetch(`${chatApi}/uploads`, {
      method: "POST",
      body: form,
    });

    if (!res.ok) {
      throw new Error(`UPLOAD_FAILED_${res.status}`);
    }

    return (await res.json()) as ChatAttachmentType;
  }, []);

  const handleFileSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";

    if (files.length === 0) return;

    const remaining = MAX_ATTACHMENTS - pendingAttachments.length;

    if (remaining <= 0) {
      setError(`You can attach up to ${MAX_ATTACHMENTS} files per message.`);
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      const uploaded: ChatAttachmentType[] = [];

      for (const file of files.slice(0, remaining)) {
        uploaded.push(await uploadFile(file));
      }

      setPendingAttachments((prev) => [...prev, ...uploaded]);
    } catch (uploadError) {
      console.log("UPLOAD CHAT FILE ERROR:", uploadError);
      setError("Unable to upload the file. Max size is 50MB.");
    } finally {
      setIsUploading(false);
    }
  };

  const removeAttachment = (url: string) => {
    setPendingAttachments((prev) => prev.filter((item) => item.url !== url));
  };

  const handleSend = async (event: FormEvent) => {
    event.preventDefault();

    const content = text.trim();
    const current = conversationRef.current;
    const attachments = pendingAttachments;

    if ((!content && attachments.length === 0) || !current || isSending) {
      return;
    }

    setIsSending(true);
    setError(null);

    try {
      const res = await authorizedFetch(
        `/conversations/${current._id}/messages`,
        {
          method: "POST",
          body: JSON.stringify({ content, attachments }),
        },
      );

      const message: ChatMessageType = await res.json();

      setMessages((prev) =>
        prev.some((item) => item._id === message._id)
          ? prev
          : [...prev, message],
      );
      setText("");
      setPendingAttachments([]);
    } catch (sendError) {
      console.log("SEND CHAT ERROR:", sendError);
      setError("Unable to send your message. Please try again.");
    } finally {
      setIsSending(false);
    }
  };

  const unread = conversation?.userUnread ?? 0;

  return (
    <>
      {isOpen && (
        <div className="fixed bottom-24 right-4 sm:right-6 z-50 flex h-[520px] max-h-[calc(100vh-8rem)] w-[calc(100vw-2rem)] sm:w-[380px] flex-col overflow-hidden rounded-lg border-1 border-gray-100 bg-white shadow-lg">
          {/* HEADER */}
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-800 text-white">
                <MessageCircle className="h-4 w-4" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium">Customer Support</span>
                <span className="flex items-center gap-1.5 text-xs text-gray-500">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isConnected ? "bg-green-500" : "bg-gray-300"
                    }`}
                  />
                  {isConnected ? "Online" : "Connecting..."}
                </span>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close chat"
              onClick={() => setIsOpen(false)}
              className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* SIGNED OUT */}
          {!isLoaded ? (
            <div className="flex flex-1 items-center justify-center">
              <LoaderCircle className="h-5 w-5 animate-spin text-gray-400" />
            </div>
          ) : !isSignedIn ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-600">
                <MessageCircle className="h-5 w-5" />
              </div>
              <p className="text-sm text-gray-500">
                Sign in to chat with our support team.
              </p>
              <Link
                href="/sign-in"
                className="rounded-lg bg-gray-800 p-2 px-4 text-sm font-medium text-white hover:bg-gray-900"
              >
                Sign in
              </Link>
            </div>
          ) : (
            <>
              {/* MESSAGES */}
              <div className="flex-1 overflow-y-auto bg-gray-50 px-4 py-4">
                {isLoading ? (
                  <div className="flex h-full items-center justify-center">
                    <LoaderCircle className="h-5 w-5 animate-spin text-gray-400" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
                    <p className="text-sm font-medium text-gray-700">
                      How can we help you?
                    </p>
                    <p className="text-xs text-gray-500">
                      Send us a message and our team will reply as soon as
                      possible.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {messages.map((message) => (
                      <div
                        key={message._id}
                        className={`flex flex-col gap-1 ${
                          message.senderRole === "user"
                            ? "items-end"
                            : "items-start"
                        }`}
                      >
                        <div
                          className={`flex max-w-[80%] min-w-0 flex-col gap-1.5 overflow-hidden rounded-lg px-3 py-2 text-sm ${
                            message.senderRole === "user"
                              ? "rounded-br-none bg-gray-800 text-white"
                              : "rounded-bl-none border-1 border-gray-100 bg-white text-gray-800 shadow-sm"
                          }`}
                        >
                          {message.attachments?.length > 0 && (
                            <div className="flex w-full flex-col gap-1.5">
                              {message.attachments.map((attachment) => (
                                <AttachmentBubble
                                  key={attachment.url}
                                  attachment={attachment}
                                  isOwn={message.senderRole === "user"}
                                />
                              ))}
                            </div>
                          )}
                          {message.content && (
                            <p className="whitespace-pre-wrap break-words">
                              {message.content}
                            </p>
                          )}
                        </div>
                        <span className="text-[10px] text-gray-400">
                          {formatTime(message.createdAt)}
                        </span>
                      </div>
                    ))}
                    <div ref={bottomRef} />
                  </div>
                )}
              </div>

              {error && (
                <p className="border-t border-red-100 bg-red-50 px-4 py-2 text-xs text-red-600">
                  {error}
                </p>
              )}

              {/* ATTACHMENT PREVIEW */}
              {pendingAttachments.length > 0 && (
                <div className="flex flex-wrap gap-2 px-3 pt-3">
                  {pendingAttachments.map((attachment) => (
                    <div
                      key={attachment.url}
                      className="flex items-center gap-1.5 rounded-lg border-1 border-gray-100 bg-gray-50 px-2 py-1 text-xs text-gray-700"
                    >
                      {attachment.type === "image" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolveMediaUrl(attachment.url)}
                          alt=""
                          className="h-6 w-6 rounded object-cover"
                        />
                      ) : (
                        <FileText className="h-3.5 w-3.5 text-gray-500" />
                      )}
                      <span className="max-w-[140px] truncate">
                        {attachment.name || "File"}
                      </span>
                      <button
                        type="button"
                        aria-label="Remove attachment"
                        onClick={() => removeAttachment(attachment.url)}
                        className="text-gray-400 hover:text-gray-700"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* INPUT */}
              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 border-t border-gray-100 p-3"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept="image/*,video/*,.pdf,.zip,.doc,.docx,.xls,.xlsx,.txt"
                  multiple
                  onChange={handleFileSelect}
                />
                <button
                  type="button"
                  aria-label="Attach files"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading || isSending}
                  className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isUploading ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <Paperclip className="h-4 w-4" />
                  )}
                </button>
                <input
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="Type your message..."
                  maxLength={2000}
                  className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gray-400"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  disabled={
                    (!text.trim() && pendingAttachments.length === 0) ||
                    isSending ||
                    isUploading
                  }
                  className="rounded-lg bg-gray-800 p-2 text-white hover:bg-gray-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSending ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* LAUNCHER */}
      <button
        type="button"
        aria-label="Chat with support"
        onClick={() => setIsOpen((prev) => !prev)}
        className="fixed bottom-6 right-6 z-50 flex h-12 w-12 items-center justify-center rounded-full bg-gray-800 text-white shadow-lg hover:bg-gray-900"
      >
        {isOpen ? (
          <X className="h-5 w-5" />
        ) : (
          <MessageCircle className="h-5 w-5" />
        )}
        {!isOpen && unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-medium text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
    </>
  );
};

export default ChatWidget;
