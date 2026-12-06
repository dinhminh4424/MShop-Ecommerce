import { Order, Voucher } from "@repo/order-db";
import type {
  VoucherDiscountType,
  VoucherInputType,
  VoucherType,
  VoucherValidationType,
} from "@repo/types";

const VOUCHER_CODE_PATTERN = /^[A-Z0-9_-]{3,30}$/;

/** Dòng voucher rút gọn sau lean() (timestamps không có trong schema type). */
export type LeanVoucher = {
  _id: { toString(): string };
  code: string;
  description?: string | null;
  discountType: VoucherDiscountType;
  discountValue: number;
  maxDiscountAmount?: number | null;
  minOrderAmount?: number | null;
  maxUses?: number | null;
  startsAt?: Date | null;
  expiresAt?: Date | null;
  active?: boolean | null;
  createdAt?: Date | null;
  updatedAt?: Date | null;
};

export class VoucherError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const round2 = (value: number) => Math.round(value * 100) / 100;

const iso = (value?: Date | null) => (value ? value.toISOString() : null);

const toOptionalDate = (value: unknown, label: string) => {
  if (value === undefined || value === null || value === "") return null;

  const date = new Date(value as string);

  if (Number.isNaN(date.getTime())) {
    throw new VoucherError(400, `${label} không hợp lệ!`);
  }

  return date;
};

const toNonNegativeNumber = (value: unknown, label: string) => {
  if (value === undefined || value === null || value === "") return 0;

  const number = Number(value);

  if (!Number.isFinite(number) || number < 0) {
    throw new VoucherError(400, `${label} không hợp lệ!`);
  }

  return round2(number);
};

export const toVoucherDTO = (
  voucher: LeanVoucher,
  usedCount = 0,
): VoucherType => ({
  _id: voucher._id.toString(),
  code: voucher.code,
  description: voucher.description ?? "",
  discountType: voucher.discountType,
  discountValue: voucher.discountValue,
  maxDiscountAmount: voucher.maxDiscountAmount ?? 0,
  minOrderAmount: voucher.minOrderAmount ?? 0,
  maxUses: voucher.maxUses ?? 0,
  startsAt: iso(voucher.startsAt),
  expiresAt: iso(voucher.expiresAt),
  active: voucher.active ?? true,
  usedCount,
  createdAt: iso(voucher.createdAt),
  updatedAt: iso(voucher.updatedAt),
});

/** Kiểm tra và chuẩn hoá payload tạo/sửa voucher từ trang quản trị. */
export const parseVoucherInput = (body: VoucherInputType) => {
  const code =
    typeof body.code === "string" ? body.code.trim().toUpperCase() : "";

  if (!VOUCHER_CODE_PATTERN.test(code)) {
    throw new VoucherError(
      400,
      "Mã voucher phải dài 3-30 ký tự, chỉ gồm chữ, số, gạch ngang hoặc gạch dưới!",
    );
  }

  const discountType = body.discountType;

  if (discountType !== "percent" && discountType !== "fixed") {
    throw new VoucherError(400, "Loại giảm giá không hợp lệ!");
  }

  const discountValue = Number(body.discountValue);

  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    throw new VoucherError(400, "Giá trị giảm phải lớn hơn 0!");
  }

  if (discountType === "percent" && discountValue > 100) {
    throw new VoucherError(
      400,
      "Voucher phần trăm không được vượt quá 100%!",
    );
  }

  const maxUses = Number(body.maxUses ?? 0);

  if (!Number.isInteger(maxUses) || maxUses < 0) {
    throw new VoucherError(400, "Tổng lượt dùng không hợp lệ!");
  }

  const startsAt = toOptionalDate(body.startsAt, "Thời gian bắt đầu");
  const expiresAt = toOptionalDate(body.expiresAt, "Thời gian kết thúc");

  if (startsAt && expiresAt && startsAt.getTime() >= expiresAt.getTime()) {
    throw new VoucherError(
      400,
      "Thời gian kết thúc phải sau thời gian bắt đầu!",
    );
  }

  return {
    code,
    description:
      typeof body.description === "string"
        ? body.description.trim().slice(0, 200)
        : "",
    discountType,
    discountValue: round2(discountValue),
    // Giảm tối đa chỉ có ý nghĩa với voucher phần trăm
    maxDiscountAmount:
      discountType === "percent"
        ? toNonNegativeNumber(body.maxDiscountAmount, "Giảm tối đa")
        : 0,
    minOrderAmount: toNonNegativeNumber(
      body.minOrderAmount,
      "Giá trị đơn tối thiểu",
    ),
    maxUses,
    startsAt,
    expiresAt,
    active: body.active !== false,
  };
};

const computeDiscount = (voucher: LeanVoucher, subtotal: number) => {
  let discount =
    voucher.discountType === "percent"
      ? (subtotal * voucher.discountValue) / 100
      : voucher.discountValue;

  const cap = voucher.maxDiscountAmount ?? 0;

  if (voucher.discountType === "percent" && cap > 0) {
    discount = Math.min(discount, cap);
  }

  return round2(Math.min(discount, subtotal));
};

/** Tổng số đơn thành công đã dùng từng mã voucher. */
export const getVoucherUsageMap = async () => {
  const rows = await Order.aggregate<{ _id: string; count: number }>([
    { $match: { voucherCode: { $type: "string" }, status: "success" } },
    { $group: { _id: "$voucherCode", count: { $sum: 1 } } },
  ]);

  return new Map(rows.map((row) => [String(row._id).toUpperCase(), row.count]));
};

/**
 * Kiểm tra một mã cho giỏ hàng hiện tại: trạng thái, thời gian, đơn tối thiểu,
 * tổng lượt dùng và giới hạn mỗi người dùng một lần.
 */
export const validateVoucherForUser = async ({
  code,
  subtotal,
  userId,
}: {
  code: string;
  subtotal: number;
  userId: string;
}): Promise<VoucherValidationType> => {
  const normalizedCode =
    typeof code === "string" ? code.trim().toUpperCase() : "";

  if (!normalizedCode) {
    throw new VoucherError(400, "Vui lòng nhập mã giảm giá!");
  }

  if (!Number.isFinite(subtotal) || subtotal <= 0) {
    throw new VoucherError(400, "Giỏ hàng của bạn đang trống!");
  }

  const total = round2(subtotal);
  const voucher = (await Voucher.findOne({
    code: normalizedCode,
  }).lean()) as LeanVoucher | null;

  if (!voucher) {
    throw new VoucherError(404, "Mã giảm giá không tồn tại!");
  }

  if (!voucher.active) {
    throw new VoucherError(400, "Mã giảm giá đã bị tạm dừng!");
  }

  const now = Date.now();

  if (voucher.startsAt && voucher.startsAt.getTime() > now) {
    throw new VoucherError(400, "Mã giảm giá chưa đến thời gian sử dụng!");
  }

  if (voucher.expiresAt && voucher.expiresAt.getTime() < now) {
    throw new VoucherError(400, "Mã giảm giá đã hết hạn!");
  }

  const minOrderAmount = voucher.minOrderAmount ?? 0;

  if (total < minOrderAmount) {
    throw new VoucherError(
      400,
      `Đơn hàng tối thiểu $${minOrderAmount.toFixed(2)} để dùng mã này!`,
    );
  }

  const usedCount = await Order.countDocuments({
    voucherCode: voucher.code,
    status: "success",
  });

  const maxUses = voucher.maxUses ?? 0;

  if (maxUses > 0 && usedCount >= maxUses) {
    throw new VoucherError(400, "Mã giảm giá đã hết lượt sử dụng!");
  }

  const usedByUser = await Order.exists({
    voucherCode: voucher.code,
    status: "success",
    userId,
  });

  if (usedByUser) {
    throw new VoucherError(400, "Bạn đã sử dụng mã giảm giá này rồi!");
  }

  const discountAmount = computeDiscount(voucher, total);

  if (discountAmount <= 0) {
    throw new VoucherError(
      400,
      "Mã giảm giá không áp dụng được cho đơn hàng này!",
    );
  }

  return {
    voucher: toVoucherDTO(voucher, usedCount),
    subtotal: total,
    discountAmount,
    total: round2(total - discountAmount),
  };
};
