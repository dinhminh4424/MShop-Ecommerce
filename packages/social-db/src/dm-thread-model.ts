import mongoose, { HydratedDocument, InferSchemaType, model } from "mongoose";
const { Schema } = mongoose;

const DmParticipantSchema = new Schema(
  {
    userId: { type: String, required: true },
    name: { type: String, required: true },
    image: { type: String, default: "" },
  },
  { _id: false },
);

/**
 * Hội thoại riêng giữa hai user. `key` là cặp userId đã sắp xếp
 * (`a_b`) nên mỗi cặp chỉ tồn tại một thread, dù ai mở trước.
 * `unread` là Map userId → số tin chưa đọc của chính user đó.
 */
const DmThreadSchema = new Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    participants: {
      type: [DmParticipantSchema],
      required: true,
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
    lastSenderId: {
      type: String,
      default: "",
    },
    unread: {
      type: Map,
      of: Number,
      default: {},
    },
  },
  {
    timestamps: true,
  },
);

DmThreadSchema.index({ "participants.userId": 1 });

export type DmThreadSchemaType = InferSchemaType<typeof DmThreadSchema>;
export type DmThreadDocument = HydratedDocument<DmThreadSchemaType>;

export const DmThread = model<DmThreadSchemaType>("DmThread", DmThreadSchema);
