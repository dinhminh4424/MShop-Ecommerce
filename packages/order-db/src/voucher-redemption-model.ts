import mongoose, { InferSchemaType, model } from "mongoose";
const { Schema } = mongoose;

export const VoucherRedemptionStatuses = ["reserved", "consumed"] as const;

/**
 * Một lượt giữ chỗ / tiêu thụ voucher.
 *
 * Luồng: tạo phiên thanh toán → tạo bản ghi `reserved` (giữ lượt) → thanh toán
 * thành công chuyển `consumed`; phiên bị bỏ dở thì bản ghi hết hạn và được
 * giải phóng. Unique index (code, userId) đảm bảo mỗi người chỉ dùng mã một
 * lần kể cả khi bấm thanh toán song song; xoá bản ghi khi giải phóng để người
 * dùng có thể thử lại.
 */
const VoucherRedemptionSchema = new Schema(
  {
    holdId: {
      type: String,
      required: true,
      unique: true,
    },
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    userId: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: VoucherRedemptionStatuses,
      default: "reserved",
      required: true,
    },
    // Quá thời điểm này mà chưa thanh toán thì lượt giữ được giải phóng
    expiresAt: {
      type: Date,
      required: true,
    },
    sessionId: {
      type: String,
      default: "",
    },
    orderId: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  },
);

VoucherRedemptionSchema.index({ code: 1, userId: 1 }, { unique: true });
VoucherRedemptionSchema.index({ status: 1, expiresAt: 1 });

export type VoucherRedemptionSchemaType = InferSchemaType<
  typeof VoucherRedemptionSchema
>;

export const VoucherRedemption = model<VoucherRedemptionSchemaType>(
  "VoucherRedemption",
  VoucherRedemptionSchema,
);
