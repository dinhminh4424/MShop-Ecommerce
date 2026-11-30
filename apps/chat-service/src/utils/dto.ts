import type {
  ChatAttachmentType,
  ChatMessageType,
  ConversationType,
} from "@repo/types";

type ConversationLike = {
  _id: { toString(): string };
  userId: string;
  userName: string;
  userEmail?: string | null;
  userImage?: string | null;
  lastMessage?: string | null;
  lastMessageAt?: Date | null;
  lastSenderRole?: string | null;
  userUnread?: number | null;
  adminUnread?: number | null;
  createdAt?: Date;
};

type MessageLike = {
  _id: { toString(): string };
  conversationId: { toString(): string };
  senderRole: string;
  senderName?: string | null;
  content: string;
  attachments?: unknown;
};

type AttachmentLike = {
  url: string;
  type: string;
  name?: string | null;
  size?: number | null;
  mimeType?: string | null;
};

const toAttachmentDTO = (attachment: AttachmentLike): ChatAttachmentType => ({
  url: attachment.url,
  type:
    attachment.type === "image" || attachment.type === "video"
      ? attachment.type
      : "file",
  name: attachment.name ?? "",
  size: attachment.size ?? 0,
  mimeType: attachment.mimeType ?? "",
});

export const toConversationDTO = (
  conversation: ConversationLike,
): ConversationType => ({
  _id: conversation._id.toString(),
  userId: conversation.userId,
  userName: conversation.userName,
  userEmail: conversation.userEmail ?? "",
  userImage: conversation.userImage ?? "",
  lastMessage: conversation.lastMessage ?? "",
  lastMessageAt: (
    conversation.lastMessageAt ??
    conversation.createdAt ??
    new Date()
  ).toISOString(),
  lastSenderRole: conversation.lastSenderRole === "admin" ? "admin" : "user",
  userUnread: conversation.userUnread ?? 0,
  adminUnread: conversation.adminUnread ?? 0,
});

export const toMessageDTO = (message: MessageLike): ChatMessageType => ({
  _id: message._id.toString(),
  conversationId: message.conversationId.toString(),
  senderRole: message.senderRole === "admin" ? "admin" : "user",
  senderName: message.senderName ?? "",
  content: message.content,
  attachments: ((message.attachments ?? []) as AttachmentLike[]).map(
    toAttachmentDTO,
  ),
  createdAt: (
    (message as { createdAt?: Date }).createdAt ?? new Date()
  ).toISOString(),
});
