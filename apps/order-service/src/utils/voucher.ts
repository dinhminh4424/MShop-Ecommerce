import { randomUUID } from "node:crypto";
import { Order, Voucher, VoucherRedemption } from "@repo/order-db";
import type {
  VoucherDiscountType,
  VoucherHoldType,
  VoucherInputType,
  VoucherType,
  VoucherValidationType,
} from "@repo/types";

const VOUCHER_CODE_PATTERN = /^[A-Z0-9_-]{3,30}$/;

/** Thời gian giữ một lượt voucher cho phiên thanh toán (1 giờ). */
const HOLD_TTL_MS = 60 * 60 * 1000;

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
  usedCount?: number | null;
  reservedCount?: number | null;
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
  usedCount = voucher.usedCount ?? 0,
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

/**
 * Giải phóng các lượt giữ đã quá hạn (khách bỏ ngang phiên thanh toán).
 * Gọi trước mỗi lần giữ lượt và định kỳ từ lúc khởi động service.
 */
export const releaseExpiredReservations = async () => {
  const expired = await VoucherRedemption.find({
    status: "reserved",
    expiresAt: { $lte: new Date() },
  })
    .limit(200)
    .lean();

  let released = 0;

  for (const redemption of expired) {
    const removed = await VoucherRedemption.deleteOne({
      _id: redemption._id,
      status: "reserved",
    });

    if (!removed.deletedCount) continue;

    released += 1;

    await Voucher.updateOne(
      { code: redemption.code, reservedCount: { $gt: 0 } },
      { $inc: { reservedCount: -1 } },
    );
  }

  return released;
};

/**
 * Đồng bộ bộ đếm usedCount/reservedCount từ dữ liệu thật.
 *
 * Chạy lúc khởi động để voucher tạo trước khi có bộ đếm (hoặc đơn cũ) vẫn
 * được tính đúng khi kiểm tra giới hạn lượt dùng.
 */
export const syncVoucherCounters = async () => {
  const [usageRows, reservedRows, vouchers] = await Promise.all([
    Order.aggregate<{ _id: string; count: number }>([
      { $match: { voucherCode: { $type: "string" }, status: "success" } },
      { $group: { _id: "$voucherCode", count: { $sum: 1 } } },
    ]),
    VoucherRedemption.aggregate<{ _id: string; count: number }>([
      {
        $match: {
          status: "reserved",
          expiresAt: { $gt: new Date() },
        },
      },
      { $group: { _id: "$code", count: { $sum: 1 } } },
    ]),
    Voucher.find().select("_id code").lean(),
  ]);

  const usedMap = new Map(
    usageRows.map((row) => [String(row._id).toUpperCase(), row.count]),
  );
  const reservedMap = new Map(
    reservedRows.map((row) => [String(row._id).toUpperCase(), row.count]),
  );

  for (const voucher of vouchers) {
    await Voucher.updateOne(
      { _id: voucher._id },
      {
        $set: {
          usedCount: usedMap.get(voucher.code) ?? 0,
          reservedCount: reservedMap.get(voucher.code) ?? 0,
        },
      },
    );
  }

  return vouchers.length;
};

/** Tìm voucher và kiểm tra các điều kiện tĩnh của một đơn hàng. */
const loadVoucherForOrder = async (code: string, subtotal: number) => {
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

  return { voucher, total };
};

/** Kiểm tra nhanh còn lượt dựa trên bộ đếm (cổng chặn thật là $inc nguyên tử). */
const assertUsesLeft = (voucher: LeanVoucher) => {
  const maxUses = voucher.maxUses ?? 0;
  const used = voucher.usedCount ?? 0;
  const reserved = voucher.reservedCount ?? 0;

  if (maxUses > 0 && used + reserved >= maxUses) {
    throw new VoucherError(400, "Mã giảm giá đã hết lượt sử dụng!");
  }
};

/**
 * Mỗi người chỉ dùng một lần. Kiểm tra cả lịch sử đơn (đơn cũ trước khi có
 * bản ghi redemption) lẫn bản ghi đã tiêu thụ hiện tại.
 */
const assertNotUsedByUser = async (code: string, userId: string) => {
  const [usedBefore, redemption] = await Promise.all([
    Order.exists({ voucherCode: code, status: "success", userId }),
    VoucherRedemption.findOne({ code, userId }).lean(),
  ]);

  if (usedBefore || redemption?.status === "consumed") {
    throw new VoucherError(400, "Bạn đã sử dụng mã giảm giá này rồi!");
  }

  return redemption;
};

/** Tính số tiền giảm, chặn trường hợp không còn gì để giảm. */
const resolveDiscount = (voucher: LeanVoucher, total: number) => {
  const discountAmount = computeDiscount(voucher, total);

  if (discountAmount <= 0) {
    throw new VoucherError(
      400,
      "Mã giảm giá không áp dụng được cho đơn hàng này!",
    );
  }

  return discountAmount;
};

/**
 * Kiểm tra một mã cho giỏ hàng hiện tại (chỉ đọc, dùng để hiển thị trước khi
 * thanh toán). Lượt dùng thật được giữ ở `holdVoucherForUser`.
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
  const { voucher, total } = await loadVoucherForOrder(code, subtotal);

  assertUsesLeft(voucher);
  await assertNotUsedByUser(voucher.code, userId);

  const discountAmount = resolveDiscount(voucher, total);

  return {
    voucher: toVoucherDTO(voucher),
    subtotal: total,
    discountAmount,
    total: round2(total - discountAmount),
  };
};

/**
 * Giữ một lượt voucher cho phiên thanh toán sắp tạo.
 *
 * Chống race theo 2 lớp:
 * 1. Unique index (code, userId) của VoucherRedemption: hai lần bấm thanh toán
 *    song song của cùng người chỉ tạo được một bản ghi.
 * 2. `$inc reservedCount` có điều kiện `$expr` trên Voucher: hai người khác
 *    nhau không thể cùng vượt quá maxUses.
 */
export const holdVoucherForUser = async ({
  code,
  subtotal,
  userId,
}: {
  code: string;
  subtotal: number;
  userId: string;
}): Promise<VoucherHoldType> => {
  await releaseExpiredReservations();

  const { voucher, total } = await loadVoucherForOrder(code, subtotal);

  assertUsesLeft(voucher);

  const discountAmount = resolveDiscount(voucher, total);
  const validation: VoucherValidationType = {
    voucher: toVoucherDTO(voucher),
    subtotal: total,
    discountAmount,
    total: round2(total - discountAmount),
  };

  let existing = await assertNotUsedByUser(voucher.code, userId);

  if (existing) {
    if (existing.expiresAt.getTime() > Date.now()) {
      // Khách thử lại thanh toán: dùng lại lượt giữ còn hạn, tránh chặn họ
      // suốt 1 giờ chỉ vì phiên trước bị bỏ dở.
      return { ...validation, holdId: existing.holdId };
    }

    // Lượt giữ đã quá hạn nhưng chưa được dọn — giải phóng rồi tạo mới
    await VoucherRedemption.deleteOne({
      _id: existing._id,
      status: "reserved",
    });
    await Voucher.updateOne(
      { code: voucher.code, reservedCount: { $gt: 0 } },
      { $inc: { reservedCount: -1 } },
    );
    existing = null;
  }

  const holdId = randomUUID();

  try {
    await VoucherRedemption.create({
      holdId,
      code: voucher.code,
      userId,
      status: "reserved",
      expiresAt: new Date(Date.now() + HOLD_TTL_MS),
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      throw new VoucherError(
        400,
        "Bạn đang giữ mã này cho một phiên thanh toán khác!",
      );
    }

    throw error;
  }

  const reserved = await Voucher.findOneAndUpdate(
    {
      code: voucher.code,
      $expr: {
        $or: [
          { $eq: [{ $ifNull: ["$maxUses", 0] }, 0] },
          {
            $lt: [
              {
                $add: [
                  { $ifNull: ["$usedCount", 0] },
                  { $ifNull: ["$reservedCount", 0] },
                ],
              },
              { $ifNull: ["$maxUses", 0] },
            ],
          },
        ],
      },
    },
    { $inc: { reservedCount: 1 } },
  );

  if (!reserved) {
    await VoucherRedemption.deleteOne({ holdId }).catch(() => null);
    throw new VoucherError(400, "Mã giảm giá đã hết lượt sử dụng!");
  }

  return {
    voucher: toVoucherDTO(voucher),
    subtotal: total,
    discountAmount,
    total: round2(total - discountAmount),
    holdId,
  };
};

/** Giải phóng lượt giữ khi tạo phiên thanh toán thất bại. */
export const releaseVoucherHold = async ({
  holdId,
  userId,
}: {
  holdId: string;
  userId: string;
}) => {
  const deleted = await VoucherRedemption.findOneAndDelete({
    holdId,
    userId,
    status: "reserved",
  }).lean();

  if (!deleted) return false;

  await Voucher.updateOne(
    { code: deleted.code, reservedCount: { $gt: 0 } },
    { $inc: { reservedCount: -1 } },
  );

  return true;
};

/**
 * Chuyển lượt giữ thành đã dùng khi đơn được tạo từ `payment.successful`.
 * Idempotent: sự kiện lặp lại chỉ khớp bản ghi `reserved` một lần.
 */
export const consumeVoucherHold = async ({
  holdId,
  userId,
  sessionId,
  orderId,
}: {
  holdId: string;
  userId: string;
  sessionId?: string;
  orderId?: string;
}) => {
  const redemption = await VoucherRedemption.findOneAndUpdate(
    { holdId, userId, status: "reserved" },
    {
      $set: {
        status: "consumed",
        sessionId: sessionId ?? "",
        orderId: orderId ?? "",
      },
    },
    { new: true },
  ).lean();

  if (!redemption) return false;

  await Voucher.updateOne(
    { code: redemption.code },
    { $inc: { usedCount: 1 } },
  );
  await Voucher.updateOne(
    { code: redemption.code, reservedCount: { $gt: 0 } },
    { $inc: { reservedCount: -1 } },
  );

  return true;
};
