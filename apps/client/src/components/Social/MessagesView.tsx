"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { formatSocialTime, socialFetch } from "@/lib/social-client";
import { useSocialSocket } from "@/lib/use-social-socket";
import type { DmMessageType, DmThreadType } from "@repo/types";
import { ArrowLeft, LoaderCircle, Send } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { toast } from "react-toastify";

import Avatar from "./Avatar";

const MessagesView = () => {
  const { isLoaded, isSignedIn, user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const threadParam = searchParams.get("thread");
  const userParam = searchParams.get("user");

  const [threads, setThreads] = useState<DmThreadType[]>([]);
  const [activeId, setActiveId] = useState<string | null>(threadParam);
  const [messages, setMessages] = useState<DmMessageType[]>([]);
  const [text, setText] = useState("");
  const [isLoadingThreads, setIsLoadingThreads] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeIdRef = useRef<string | null>(threadParam);
  const joinedThreadRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  const otherParticipant = useCallback(
    (thread: DmThreadType) =>
      thread.participants.find((item) => item.userId !== user?.id) ??
      thread.participants[0],
    [user?.id],
  );

  const activeThread = useMemo(
    () => threads.find((item) => item._id === activeId) ?? null,
    [threads, activeId],
  );

  const loadThreads = useCallback(async () => {
    setIsLoadingThreads(true);

    try {
      const res = await socialFetch("/dm/threads");
      setThreads((await res.json()) as DmThreadType[]);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Không thể tải danh sách hội thoại!",
      );
    } finally {
      setIsLoadingThreads(false);
    }
  }, []);

  const markAsRead = useCallback(async (threadId: string) => {
    try {
      await socialFetch(`/dm/threads/${threadId}/read`, { method: "POST" });
      setThreads((prev) =>
        prev.map((item) =>
          item._id === threadId ? { ...item, unread: 0 } : item,
        ),
      );
    } catch (readError) {
      console.log("MARK DM READ ERROR:", readError);
    }
  }, []);

  // Mở hội thoại theo user (?user=<id>) khi bấm "Nhắn tin" từ hồ sơ
  useEffect(() => {
    if (!isSignedIn || !userParam || threadParam) return;

    let cancelled = false;

    void (async () => {
      try {
        const res = await socialFetch("/dm/threads", {
          method: "POST",
          body: JSON.stringify({ userId: userParam }),
        });
        const thread = (await res.json()) as DmThreadType;

        if (cancelled) return;

        setThreads((prev) =>
          prev.some((item) => item._id === thread._id)
            ? prev
            : [thread, ...prev],
        );
        setActiveId(thread._id);
        router.replace(`/social/messages?thread=${thread._id}`, {
          scroll: false,
        });
      } catch (openError) {
        toast.error(
          openError instanceof Error
            ? openError.message
            : "Không thể mở hội thoại!",
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isSignedIn, userParam, threadParam, router]);

  useEffect(() => {
    if (!isSignedIn) {
      setIsLoadingThreads(false);
      return;
    }

    void loadThreads();
  }, [isSignedIn, loadThreads]);

  // Nạp tin nhắn + đánh dấu đã đọc khi đổi hội thoại
  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }

    let cancelled = false;

    setIsLoadingMessages(true);
    setError(null);

    void (async () => {
      try {
        const res = await socialFetch(`/dm/threads/${activeId}/messages`);
        const data = (await res.json()) as DmMessageType[];

        if (cancelled) return;

        setMessages(data);
        await markAsRead(activeId);
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Không thể tải tin nhắn!",
          );
        }
      } finally {
        if (!cancelled) setIsLoadingMessages(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeId, markAsRead]);

  const { socketRef, isConnected } = useSocialSocket({
    enabled: isSignedIn,
    onNotification: (notification) => {
      // Đang mở đúng hội thoại thì không cần toast
      if (
        notification.type === "dm" &&
        notification.threadId === activeIdRef.current
      ) {
        return;
      }

      toast.info(notification.message);
    },
    onDmMessage: (message) => {
      if (message.threadId === activeIdRef.current) {
        setMessages((prev) =>
          prev.some((item) => item._id === message._id)
            ? prev
            : [...prev, message],
        );
        void markAsRead(message.threadId);
      }

      // Cập nhật danh sách hội thoại (preview + thứ tự + unread)
      void loadThreads();
    },
  });

  // Join/leave phòng socket theo hội thoại đang mở
  useEffect(() => {
    const socket = socketRef.current;

    if (!socket || !activeId) return;

    socket.emit("social:dm-join", activeId);

    const previous = joinedThreadRef.current;
    joinedThreadRef.current = activeId;

    return () => {
      if (previous) {
        socket.emit("social:dm-leave", previous);
      }
    };
  }, [socketRef, activeId, isConnected]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const openThread = (threadId: string) => {
    setActiveId(threadId);
    router.replace(`/social/messages?thread=${threadId}`, { scroll: false });
  };

  const closeThread = () => {
    setActiveId(null);
    router.replace("/social/messages", { scroll: false });
  };

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();

    const content = text.trim();

    if (!content || !activeId || isSending) return;

    setIsSending(true);
    setError(null);

    try {
      const res = await socialFetch(`/dm/threads/${activeId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content }),
      });
      const message = (await res.json()) as DmMessageType;

      setMessages((prev) =>
        prev.some((item) => item._id === message._id)
          ? prev
          : [...prev, message],
      );
      setText("");
      setThreads((prev) =>
        prev.map((item) =>
          item._id === activeId
            ? {
                ...item,
                lastMessage: content,
                lastMessageAt: message.createdAt,
                lastSenderId: message.senderId,
              }
            : item,
        ),
      );
    } catch (sendError) {
      setError(
        sendError instanceof Error
          ? sendError.message
          : "Không thể gửi tin nhắn!",
      );
    } finally {
      setIsSending(false);
    }
  };

  if (!isLoaded) {
    return (
      <div className="mt-10 flex justify-center">
        <LoaderCircle className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="mt-10 flex flex-col items-center gap-3 rounded-lg border border-dashed border-gray-200 p-10 text-center">
        <p className="text-sm text-gray-600">
          Đăng nhập để nhắn tin với thành viên khác.
        </p>
        <Link
          href="/sign-in"
          className="rounded-md bg-gray-800 px-4 py-2 text-sm font-medium text-white hover:bg-gray-900"
        >
          Đăng nhập
        </Link>
      </div>
    );
  }

  const activeOther = activeThread ? otherParticipant(activeThread) : null;

  return (
    <div className="mt-8 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Tin nhắn</h1>
          <p className="text-sm text-gray-500">
            Trò chuyện riêng với người mua khác trong cộng đồng.
          </p>
        </div>
        <Link href="/social" className="text-sm underline">
          Bảng tin
        </Link>
      </div>

      <div className="flex h-[70vh] min-h-[420px] overflow-hidden rounded-lg border border-gray-200">
        {/* THREAD LIST */}
        <div
          className={`w-full shrink-0 flex-col overflow-y-auto border-r border-gray-100 md:flex md:w-72 ${
            activeId ? "hidden" : "flex"
          }`}
        >
          {isLoadingThreads ? (
            <div className="flex justify-center py-6">
              <LoaderCircle className="h-5 w-5 animate-spin text-gray-400" />
            </div>
          ) : threads.length === 0 ? (
            <p className="p-4 text-xs text-gray-500">
              Chưa có hội thoại. Mở hồ sơ một thành viên và bấm{" "}
              <span className="font-medium">Nhắn tin</span> để bắt đầu.
            </p>
          ) : (
            <ul>
              {threads.map((thread) => {
                const other = otherParticipant(thread);

                if (!other) return null;

                return (
                  <li key={thread._id}>
                    <button
                      type="button"
                      onClick={() => openThread(thread._id)}
                      className={`flex w-full items-center gap-3 border-b border-gray-100 px-3 py-3 text-left hover:bg-gray-50 ${
                        thread._id === activeId ? "bg-gray-50" : ""
                      }`}
                    >
                      <Avatar name={other.name} image={other.image} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">
                            {other.name}
                          </span>
                          <span className="ml-auto shrink-0 text-[10px] text-gray-400">
                            {formatSocialTime(thread.lastMessageAt)}
                          </span>
                        </div>
                        <p className="truncate text-xs text-gray-500">
                          {thread.lastSenderId === user?.id ? "Bạn: " : ""}
                          {thread.lastMessage || "Bắt đầu trò chuyện"}
                        </p>
                      </div>
                      {thread.unread > 0 && (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-medium text-white">
                          {thread.unread > 9 ? "9+" : thread.unread}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* CONVERSATION */}
        <div
          className={`min-w-0 flex-1 flex-col ${
            activeId ? "flex" : "hidden md:flex"
          }`}
        >
          {!activeThread || !activeOther ? (
            <div className="flex flex-1 items-center justify-center px-6 text-center text-sm text-gray-500">
              Chọn một hội thoại để bắt đầu nhắn tin.
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-3">
                <button
                  type="button"
                  aria-label="Quay lại danh sách"
                  onClick={closeThread}
                  className="rounded-md p-1 text-gray-500 hover:bg-gray-100 md:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <Link href={`/social/u/${activeOther.userId}`}>
                  <Avatar
                    name={activeOther.name}
                    image={activeOther.image}
                    size={36}
                  />
                </Link>
                <div className="min-w-0">
                  <Link
                    href={`/social/u/${activeOther.userId}`}
                    className="block truncate text-sm font-medium hover:underline"
                  >
                    {activeOther.name}
                  </Link>
                  <span className="flex items-center gap-1.5 text-xs text-gray-500">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isConnected ? "bg-green-500" : "bg-gray-300"
                      }`}
                    />
                    {isConnected ? "Trực tuyến" : "Đang kết nối..."}
                  </span>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto bg-gray-50 px-4 py-4">
                {isLoadingMessages ? (
                  <div className="flex h-full items-center justify-center">
                    <LoaderCircle className="h-5 w-5 animate-spin text-gray-400" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
                    <p className="text-sm font-medium text-gray-700">
                      Bắt đầu trò chuyện với {activeOther.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      Hỏi về sản phẩm, kích thước hoặc cách phối đồ.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {messages.map((message) => {
                      const isOwn = message.senderId === user?.id;

                      return (
                        <div
                          key={message._id}
                          className={`flex ${
                            isOwn ? "justify-end" : "justify-start"
                          }`}
                        >
                          <div
                            className={`flex max-w-[80%] flex-col gap-1 ${
                              isOwn ? "items-end" : "items-start"
                            }`}
                          >
                            <div
                              className={`rounded-lg px-3 py-2 text-sm ${
                                isOwn
                                  ? "rounded-br-none bg-gray-800 text-white"
                                  : "rounded-bl-none border border-gray-100 bg-white text-gray-800 shadow-sm"
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words">
                                {message.content}
                              </p>
                            </div>
                            <span className="text-[10px] text-gray-400">
                              {formatSocialTime(message.createdAt)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={bottomRef} />
                  </div>
                )}
              </div>

              {error && (
                <p className="border-t border-red-100 bg-red-50 px-4 py-2 text-xs text-red-600">
                  {error}
                </p>
              )}

              <form
                onSubmit={sendMessage}
                className="flex items-center gap-2 border-t border-gray-100 p-3"
              >
                <input
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder={`Nhắn cho ${activeOther.name}...`}
                  maxLength={2000}
                  className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gray-400"
                />
                <button
                  type="submit"
                  aria-label="Gửi tin nhắn"
                  disabled={!text.trim() || isSending}
                  className="rounded-lg bg-gray-800 p-2 text-white hover:bg-gray-900 disabled:opacity-50"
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
      </div>
    </div>
  );
};

export default MessagesView;
