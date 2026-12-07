import mongoose, { InferSchemaType, model } from "mongoose";
const { Schema } = mongoose;

export const VoucherDiscountTypes = ["percent", "fixed"] as const;

/**
 * Mã giảm giá áp cho toàn bộ đơn hàng.
 *
 * Đơn vị tiền tệ trong voucher là USD (khớp giá sản phẩm); đơn hàng lưu
 * amount/discountAmount bằng cent theo dữ liệu Stripe trả về.
 */
const VoucherSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
    },
    discountType: {
      type: String,
      enum: VoucherDiscountTypes,
      required: true,
    },
    // percent: 0-100 | fixed: số tiền USD
    discountValue: {
      type: Number,
      required: true,
    },
    // Giảm tối đa cho voucher % (USD), 0 = không giới hạn
    maxDiscountAmount: {
      type: Number,
      default: 0,
    },
    minOrderAmount: {
      type: Number,
      default: 0,
    },
    // 0 = không giới hạn tổng lượt dùng
    maxUses: {
      type: Number,
      default: 0,
    },
    startsAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    active: {
      type: Boolean,
      default: true,
    },
    // Bộ đếm phục vụ giới hạn lượt dùng, cập nhật nguyên tử khi giữ/tiêu thụ
    // lượt. usedCount = đã tiêu thụ, reservedCount = đang giữ cho phiên
    // thanh toán chưa hoàn tất.
    usedCount: {
      type: Number,
      default: 0,
    },
    reservedCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

export type VoucherSchemaType = InferSchemaType<typeof VoucherSchema>;

export const Voucher = model<VoucherSchemaType>("Voucher", VoucherSchema);
