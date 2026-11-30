import type { ChatAttachmentType, ChatSenderRole } from "@repo/types";
import { Message, type ConversationDocument } from "@repo/chat-db";
import { emitMessage } from "./broadcast.js";
import { toConversationDTO, toMessageDTO } from "./dto.js";
import { MAX_ATTACHMENTS_PER_MESSAGE, UPLOAD_PREFIX } from "./uploads.js";

const MAX_MESSAGE_LENGTH = 2000;

export class ChatError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "ChatError";
    this.statusCode = statusCode;
  }
}

/**
 * Chỉ chấp nhận file do chat-service tự upload (tránh user gửi URL lạ),
 * giới hạn số lượng và chuẩn hoá lại dữ liệu trước khi lưu.
 */
const normalizeAttachments = (attachments: ChatAttachmentType[] = []) =>
  attachments
    .filter(
      (item) =>
        item &&
        typeof item.url === "string" &&
        item.url.startsWith(UPLOAD_PREFIX),
    )
    .slice(0, MAX_ATTACHMENTS_PER_MESSAGE)
    .map((item) => ({
      url: item.url,
      type:
        item.type === "image" || item.type === "video"
          ? item.type
          : ("file" as const),
      name: (item.name ?? "").slice(0, 200),
      size: Number(item.size) || 0,
      mimeType: item.mimeType ?? "",
    }));

const buildPreview = (
  text: string,
  attachments: ReturnType<typeof normalizeAttachments>,
) => {
  if (text) return text;

  const [first] = attachments;

  if (first?.type === "image") return "[Image]";
  if (first?.type === "video") return "[Video]";

  return "[Attachment]";
};

/**
 * Lưu tin nhắn, cập nhật thông tin cuối của hội thoại,
 * tăng số tin chưa đọc của phía còn lại và broadcast realtime.
 */
export const createMessage = async ({
  conversation,
  senderRole,
  senderId,
  content,
  attachments = [],
}: {
  conversation: ConversationDocument;
  senderRole: ChatSenderRole;
  senderId: string;
  content: string;
  attachments?: ChatAttachmentType[];
}) => {
  const text = content.trim();
  const normalizedAttachments = normalizeAttachments(attachments);

  if (!text && normalizedAttachments.length === 0) {
    throw new ChatError("Message content or attachment is required");
  }

  if (text.length > MAX_MESSAGE_LENGTH) {
    throw new ChatError(
      `Message must be at most ${MAX_MESSAGE_LENGTH} characters`,
    );
  }

  const message = await Message.create({
    conversationId: conversation._id,
    senderRole,
    senderId,
    senderName: senderRole === "admin" ? "Support Team" : conversation.userName,
    content: text,
    attachments: normalizedAttachments,
  });

  conversation.lastMessage = buildPreview(text, normalizedAttachments);
  conversation.lastMessageAt = new Date();
  conversation.lastSenderRole = senderRole;

  if (senderRole === "admin") {
    conversation.userUnread = (conversation.userUnread ?? 0) + 1;
  } else {
    conversation.adminUnread = (conversation.adminUnread ?? 0) + 1;
  }

  await conversation.save();

  const messageDTO = toMessageDTO(message);
  const conversationDTO = toConversationDTO(conversation);

  emitMessage(messageDTO, conversationDTO);

  return { message: messageDTO, conversation: conversationDTO };
};
