export type ChatSenderRole = "user" | "admin";

export type ChatAttachmentType = {
  /** Đường dẫn tương đối (/uploads/...) hoặc URL tuyệt đối */
  url: string;
  type: "image" | "video" | "file";
  name: string;
  size: number;
  mimeType: string;
};

export type ConversationType = {
  _id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userImage: string;
  lastMessage: string;
  lastMessageAt: string;
  lastSenderRole: ChatSenderRole;
  userUnread: number;
  adminUnread: number;
};

export type ChatMessageType = {
  _id: string;
  conversationId: string;
  senderRole: ChatSenderRole;
  senderName: string;
  content: string;
  attachments: ChatAttachmentType[];
  createdAt: string;
};

export type ChatJoinAck = {
  ok: boolean;
  error?: string;
};

/** Sự kiện client gửi lên chat-service. */
export type ChatClientEvents = {
  "chat:join": (
    conversationId: string,
    ack?: (response: ChatJoinAck) => void,
  ) => void;
};

/** Sự kiện chat-service đẩy xuống client. */
export type ChatServerEvents = {
  "chat:message": (message: ChatMessageType) => void;
  "chat:conversation-updated": (conversation: ConversationType) => void;
};
