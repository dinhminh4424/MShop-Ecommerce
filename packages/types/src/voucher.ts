import z from "zod";

/**
 * ---------- Voucher (mã giảm giá) ----------
 *
 * Quy ước đơn vị: mọi số tiền trong voucher tính bằng USD (giống giá sản phẩm).
 * Đơn hàng lưu `amount`/`discountAmount` bằng cent (lấy từ Stripe).
 */

export const VoucherDiscountTypes = ["percent", "fixed"] as const;

export type VoucherDiscountType = (typeof VoucherDiscountTypes)[number];

export type VoucherType = {
  _id: string;
  code: string;
  description: string;
  /** percent: giảm theo %, fixed: giảm số tiền cố định */
  discountType: VoucherDiscountType;
  /** Giá trị giảm: % (0-100) hoặc số tiền USD */
  discountValue: number;
  /** Giảm tối đa cho voucher % (USD), 0 = không giới hạn */
  maxDiscountAmount: number;
  /** Giá trị đơn tối thiểu (USD) để dùng voucher */
  minOrderAmount: number;
  /** Tổng số lượt dùng tối đa, 0 = không giới hạn */
  maxUses: number;
  startsAt: string | null;
  expiresAt: string | null;
  active: boolean;
  /** Số đơn thành công đã dùng voucher này */
  usedCount: number;
  createdAt: string | null;
  updatedAt: string | null;
};

export type VoucherInputType = {
  code: string;
  description?: string;
  discountType: VoucherDiscountType;
  discountValue: number;
  maxDiscountAmount?: number;
  minOrderAmount?: number;
  maxUses?: number;
  startsAt?: string | null;
  expiresAt?: string | null;
  active?: boolean;
};

/** Kết quả kiểm tra voucher cho một giỏ hàng cụ thể */
export type VoucherValidationType = {
  voucher: VoucherType;
  /** Tạm tính của giỏ hàng (USD) */
  subtotal: number;
  /** Số tiền được giảm (USD) */
  discountAmount: number;
  /** Tổng phải trả sau giảm (USD) */
  total: number;
};

/**
 * Kết quả giữ lượt voucher cho một phiên thanh toán.
 *
 * `holdId` dùng để tiêu thụ lượt khi thanh toán xong hoặc giải phóng khi tạo
 * phiên thất bại.
 */
export type VoucherHoldType = VoucherValidationType & { holdId: string };

/** Schema dùng cho form quản trị voucher */
export const voucherFormSchema = z
  .object({
    code: z
      .string({ message: "Mã voucher là bắt buộc!" })
      .trim()
      .min(3, { message: "Mã voucher phải có ít nhất 3 ký tự!" })
      .max(30, { message: "Mã voucher tối đa 30 ký tự!" })
      .regex(/^[A-Za-z0-9_-]+$/, {
        message: "Mã voucher chỉ gồm chữ, số, gạch ngang hoặc gạch dưới!",
      }),
    description: z
      .string()
      .max(200, { message: "Mô tả tối đa 200 ký tự!" })
      .optional(),
    discountType: z.enum(VoucherDiscountTypes, {
      message: "Loại giảm giá không hợp lệ!",
    }),
    discountValue: z.coerce
      .number({ message: "Giá trị giảm phải là số!" })
      .positive({ message: "Giá trị giảm phải lớn hơn 0!" }),
    maxDiscountAmount: z.coerce.number().min(0).optional(),
    minOrderAmount: z.coerce.number().min(0).optional(),
    maxUses: z.coerce.number().int().min(0).optional(),
    startsAt: z.string().optional(),
    expiresAt: z.string().optional(),
    active: z.boolean().optional(),
  })
  .refine(
    (value) => value.discountType !== "percent" || value.discountValue <= 100,
    {
      message: "Voucher phần trăm không được vượt quá 100%!",
      path: ["discountValue"],
    },
  );

export type VoucherFormInputType = z.infer<typeof voucherFormSchema>;
