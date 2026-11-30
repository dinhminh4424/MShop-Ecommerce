"use client";

import { useAuth } from "@/components/providers/AuthProvider";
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
  MessageSquare,
  Paperclip,
  Send,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { io, type Socket } from "socket.io-client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { chatApi } from "@/lib/api";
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

const formatDay = (value: string) =>
  new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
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
        isOwn
          ? "bg-primary-foreground/15 text-primary-foreground"
          : "bg-muted text-foreground"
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

const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";

const MessagesClient = () => {
  const { isSignedIn } = useAuth();

  const [conversations, setConversations] = useState<ConversationType[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [text, setText] = useState("");
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingAttachments, setPendingAttachments] = useState<
    ChatAttachmentType[]
  >([]);
  const [isUploading, setIsUploading] = useState(false);

  const socketRef = useRef<ChatSocket | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeConversation =
    conversations.find((item) => item._id === activeId) ?? null;

  const authorizedFetch = useCallback(
    async (path: string, init?: RequestInit) => {
      // Token nằm trong cookie httpOnly, proxy /api/proxy/chat tự gắn Authorization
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
        setConversations((prev) =>
          prev.map((item) =>
            item._id === conversationId ? { ...item, adminUnread: 0 } : item,
          ),
        );
      } catch (readError) {
        console.log("MARK AS READ ERROR:", readError);
      }
    },
    [authorizedFetch],
  );

  const selectConversation = useCallback(
    async (conversation: ConversationType) => {
      if (activeIdRef.current === conversation._id) return;

      activeIdRef.current = conversation._id;
      setActiveId(conversation._id);
      setMessages([]);
      setError(null);
      setPendingAttachments([]);
      setIsLoadingMessages(true);

      // Xoá badge chưa đọc ngay, không chờ request read trả về
      setConversations((prev) =>
        prev.map((item) =>
          item._id === conversation._id ? { ...item, adminUnread: 0 } : item,
        ),
      );

      try {
        const res = await authorizedFetch(
          `/conversations/${conversation._id}/messages`,
        );
        const history: ChatMessageType[] = await res.json();

        setMessages(history);

        socketRef.current?.emit("chat:join", conversation._id);

        await markAsRead(conversation._id);
      } catch (loadError) {
        console.log("LOAD MESSAGES ERROR:", loadError);
        setError("Unable to load this conversation.");
      } finally {
        setIsLoadingMessages(false);
      }
    },
    [authorizedFetch, markAsRead],
  );

  // Danh sách hội thoại + socket realtime
  useEffect(() => {
    if (!isSignedIn) return;

    let isActive = true;

    const loadConversations = async () => {
      try {
        const res = await authorizedFetch("/conversations");
        const data: ConversationType[] = await res.json();

        if (!isActive) return;

        setConversations(data);

        if (!activeIdRef.current && data[0]) {
          void selectConversation(data[0]);
        }
      } catch (loadError) {
        console.log("LOAD CONVERSATIONS ERROR:", loadError);

        if (isActive) {
          setError("Unable to load conversations.");
        }
      } finally {
        if (isActive) {
          setIsLoadingList(false);
        }
      }
    };

    void loadConversations();

    const socket: ChatSocket = io(CHAT_SERVICE_URL, {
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

    socketRef.current = socket;

    socket.on("chat:message", (message) => {
      if (message.conversationId !== activeIdRef.current) return;

      setMessages((prev) =>
        prev.some((item) => item._id === message._id)
          ? prev
          : [...prev, message],
      );

      if (message.senderRole === "user") {
        void markAsRead(message.conversationId);
      }
    });

    socket.on("chat:conversation-updated", (conversation) => {
      if (!isActive) return;

      setConversations((prev) => {
        const exists = prev.some((item) => item._id === conversation._id);

        const next = exists
          ? prev.map((item) =>
              item._id === conversation._id ? conversation : item,
            )
          : [conversation, ...prev];

        return [...next].sort(
          (a, b) =>
            new Date(b.lastMessageAt).getTime() -
            new Date(a.lastMessageAt).getTime(),
        );
      });
    });

    return () => {
      isActive = false;
      socket.disconnect();
      socketRef.current = null;
    };
  }, [isSignedIn, authorizedFetch, markAsRead, selectConversation]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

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

    const targetId = activeIdRef.current;

    setIsUploading(true);
    setError(null);

    try {
      const uploaded: ChatAttachmentType[] = [];

      for (const file of files.slice(0, remaining)) {
        uploaded.push(await uploadFile(file));
      }

      // Bỏ qua nếu admin đã chuyển sang hội thoại khác trong lúc upload
      if (activeIdRef.current === targetId) {
        setPendingAttachments((prev) => [...prev, ...uploaded]);
      }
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
    const conversationId = activeIdRef.current;
    const attachments = pendingAttachments;

    if (
      (!content && attachments.length === 0) ||
      !conversationId ||
      isSending
    ) {
      return;
    }

    setIsSending(true);
    setError(null);

    try {
      const res = await authorizedFetch(
        `/conversations/${conversationId}/messages`,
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
      console.log("SEND MESSAGE ERROR:", sendError);
      setError("Unable to send the message. Please try again.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-12rem)] min-h-[520px] overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-sm">
      {/* CONVERSATION LIST */}
      <aside className="flex w-[300px] shrink-0 flex-col border-r border-border">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <span className="text-sm font-medium">Conversations</span>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {conversations.length}
          </span>
        </div>
        <div className="flex-1 overflow-y-auto">
          {isLoadingList ? (
            <div className="flex h-full items-center justify-center">
              <LoaderCircle className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
              <MessageSquare className="h-6 w-6 text-muted-foreground/60" />
              <p className="text-sm text-muted-foreground">
                No conversations yet.
              </p>
            </div>
          ) : (
            conversations.map((conversation) => (
              <button
                key={conversation._id}
                type="button"
                onClick={() => void selectConversation(conversation)}
                className={`flex w-full items-center gap-3 border-b border-border/60 px-4 py-3 text-left hover:bg-muted/60 ${
                  conversation._id === activeId ? "bg-muted" : ""
                }`}
              >
                <Avatar className="h-9 w-9">
                  <AvatarImage
                    src={conversation.userImage || undefined}
                    alt={conversation.userName}
                  />
                  <AvatarFallback>
                    {initials(conversation.userName)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">
                      {conversation.userName}
                    </span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {formatDay(conversation.lastMessageAt)}
                    </span>
                  </div>
                  <span className="truncate text-xs text-muted-foreground">
                    {conversation.lastMessage || "No messages yet"}
                  </span>
                </div>
                {conversation.adminUnread > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-medium text-white">
                    {conversation.adminUnread > 9
                      ? "9+"
                      : conversation.adminUnread}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </aside>

      {/* THREAD */}
      <section className="flex flex-1 flex-col">
        {activeConversation ? (
          <>
            <div className="flex items-center gap-3 border-b border-border px-4 py-3">
              <Avatar className="h-9 w-9">
                <AvatarImage
                  src={activeConversation.userImage || undefined}
                  alt={activeConversation.userName}
                />
                <AvatarFallback>
                  {initials(activeConversation.userName)}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col">
                <span className="text-sm font-medium">
                  {activeConversation.userName}
                </span>
                <span className="text-xs text-muted-foreground">
                  {activeConversation.userEmail || activeConversation.userId}
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto bg-muted/40 px-4 py-4">
              {isLoadingMessages ? (
                <div className="flex h-full items-center justify-center">
                  <LoaderCircle className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full items-center justify-center">
                  <p className="text-sm text-muted-foreground">
                    No messages in this conversation yet.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {messages.map((message) => (
                    <div
                      key={message._id}
                      className={`flex flex-col gap-1 ${
                        message.senderRole === "admin"
                          ? "items-end"
                          : "items-start"
                      }`}
                    >
                      <div
                        className={`flex max-w-[70%] min-w-0 flex-col gap-1.5 overflow-hidden rounded-lg px-3 py-2 text-sm ${
                          message.senderRole === "admin"
                            ? "rounded-br-none bg-primary text-primary-foreground"
                            : "rounded-bl-none border border-border bg-card text-card-foreground shadow-sm"
                        }`}
                      >
                        {message.attachments?.length > 0 && (
                          <div className="flex w-full flex-col gap-1.5">
                            {message.attachments.map((attachment) => (
                              <AttachmentBubble
                                key={attachment.url}
                                attachment={attachment}
                                isOwn={message.senderRole === "admin"}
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
                      <span className="text-[10px] text-muted-foreground">
                        {formatTime(message.createdAt)}
                      </span>
                    </div>
                  ))}
                  <div ref={bottomRef} />
                </div>
              )}
            </div>

            {error && (
              <p className="border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-600 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400">
                {error}
              </p>
            )}

            {pendingAttachments.length > 0 && (
              <div className="flex flex-wrap gap-2 px-3 pt-3">
                {pendingAttachments.map((attachment) => (
                  <div
                    key={attachment.url}
                    className="flex items-center gap-1.5 rounded-lg border border-border bg-muted px-2 py-1 text-xs text-foreground"
                  >
                    {attachment.type === "image" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={resolveMediaUrl(attachment.url)}
                        alt=""
                        className="h-6 w-6 rounded object-cover"
                      />
                    ) : (
                      <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                    )}
                    <span className="max-w-[140px] truncate">
                      {attachment.name || "File"}
                    </span>
                    <button
                      type="button"
                      aria-label="Remove attachment"
                      onClick={() => removeAttachment(attachment.url)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-border p-3"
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
                className="rounded-lg border border-input p-2 text-muted-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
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
                placeholder="Reply to customer..."
                maxLength={2000}
                className="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus:border-ring"
              />
              <button
                type="submit"
                aria-label="Send reply"
                disabled={
                  (!text.trim() && pendingAttachments.length === 0) ||
                  isSending ||
                  isUploading
                }
                className="rounded-lg bg-primary p-2 text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSending ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2">
            <MessageSquare className="h-6 w-6 text-muted-foreground/60" />
            <p className="text-sm text-muted-foreground">
              Select a conversation to start replying.
            </p>
          </div>
        )}
      </section>
    </div>
  );
};

export default MessagesClient;
