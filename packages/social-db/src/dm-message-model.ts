import mongoose, { HydratedDocument, InferSchemaType, model } from "mongoose";
const { Schema } = mongoose;

const DmMessageSchema = new Schema(
  {
    threadId: {
      type: String,
      required: true,
      index: true,
    },
    senderId: {
      type: String,
      required: true,
    },
    senderName: {
      type: String,
      required: true,
    },
    senderImage: {
      type: String,
      default: "",
    },
    content: {
      type: String,
      required: true,
      maxlength: 2000,
    },
  },
  {
    timestamps: true,
  },
);

DmMessageSchema.index({ threadId: 1, createdAt: 1 });

export type DmMessageSchemaType = InferSchemaType<typeof DmMessageSchema>;
export type DmMessageDocument = HydratedDocument<DmMessageSchemaType>;

export const DmMessage = model<DmMessageSchemaType>(
  "DmMessage",
  DmMessageSchema,
);
