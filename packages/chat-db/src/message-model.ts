import mongoose, { HydratedDocument, InferSchemaType, model } from "mongoose";
import { ChatSenderRole } from "./conversation-model.js";
const { Schema } = mongoose;

export const ChatAttachmentKind = ["image", "video", "file"] as const;

const AttachmentSchema = new Schema(
  {
    url: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ChatAttachmentKind,
      required: true,
    },
    name: {
      type: String,
      default: "",
    },
    size: {
      type: Number,
      default: 0,
    },
    mimeType: {
      type: String,
      default: "",
    },
  },
  { _id: false },
);

const MessageSchema = new Schema(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
    },
    senderRole: {
      type: String,
      enum: ChatSenderRole,
      required: true,
    },
    senderId: {
      type: String,
      required: true,
    },
    senderName: {
      type: String,
      default: "",
    },
    content: {
      type: String,
      default: "",
      maxlength: 2000,
    },
    // Tin nhắn có thể chỉ gồm file đính kèm, không bắt buộc có text
    attachments: {
      type: [AttachmentSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

MessageSchema.index({ conversationId: 1, createdAt: 1 });

export type MessageSchemaType = InferSchemaType<typeof MessageSchema>;
export type MessageDocument = HydratedDocument<MessageSchemaType>;

export const Message = model<MessageSchemaType>("Message", MessageSchema);
