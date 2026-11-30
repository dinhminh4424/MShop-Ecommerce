import mongoose, { HydratedDocument, InferSchemaType, model } from "mongoose";
const { Schema } = mongoose;

export const ChatSenderRole = ["user", "admin"] as const;

/**
 * Mỗi user chỉ có một cuộc hội thoại với admin.
 * Số tin chưa đọc được đếm riêng cho từng phía.
 */
const ConversationSchema = new Schema(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userName: {
      type: String,
      required: true,
    },
    userEmail: {
      type: String,
      default: "",
    },
    userImage: {
      type: String,
      default: "",
    },
    lastMessage: {
      type: String,
      default: "",
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    lastSenderRole: {
      type: String,
      enum: ChatSenderRole,
      default: "user",
    },
    userUnread: {
      type: Number,
      default: 0,
    },
    adminUnread: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

export type ConversationSchemaType = InferSchemaType<typeof ConversationSchema>;
export type ConversationDocument = HydratedDocument<ConversationSchemaType>;

export const Conversation = model<ConversationSchemaType>(
  "Conversation",
  ConversationSchema,
);
