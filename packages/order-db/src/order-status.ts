/**
 * State machine trạng thái đơn hàng.
 *
 * Luồng nghiệp vụ:
 * - `success`  — Stripe đã thu tiền.
 * - `failed`   — khách chưa thanh toán được (đơn được ghi nhận nhưng không có tiền).
 * - `cancelled`— đơn chưa thanh toán bị khách/admin huỷ.
 * - `refunded` — đơn đã thanh toán được hoàn tiền (kho được cộng lại).
 *
 * `cancelled` và `refunded` là trạng thái cuối, không đi tiếp được. Đơn đã
 * thanh toán muốn dừng thì phải đi qua `refunded` để không có chuyện "huỷ" mà
 * tiền vẫn nằm ở cổng thanh toán.
 *
 * Module này cố ý không import mongoose để dùng được ở client/server và test
 * thuần mà không cần kết nối DB.
 */

export const ORDER_STATUSES = [
  "success",
  "failed",
  "cancelled",
  "refunded",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/**
 * Bảng chuyển trạng thái hợp lệ. Chuyển sang chính nó là no-op (idempotent),
 * nhờ vậy webhook/Kafka giao lặp không sinh lỗi.
 */
export const ORDER_STATUS_TRANSITIONS: Record<
  OrderStatus,
  readonly OrderStatus[]
> = {
  success: ["refunded"],
  failed: ["cancelled"],
  cancelled: [],
  refunded: [],
};

export const isOrderStatus = (value: unknown): value is OrderStatus =>
  typeof value === "string" &&
  (ORDER_STATUSES as readonly string[]).includes(value);

export const isTerminalOrderStatus = (status: OrderStatus): boolean =>
  ORDER_STATUS_TRANSITIONS[status].length === 0;

export type OrderStatusTransitionResult =
  | {
      ok: true;
      status: OrderStatus;
      /** false khi from === to: trạng thái giữ nguyên, không cần ghi gì. */
      changed: boolean;
    }
  | {
      ok: false;
      code: "unknown-status" | "invalid-transition";
      from: string;
      to: string;
      message: string;
    };

/**
 * Kiểm tra một lần chuyển trạng thái. Không bao giờ throw để router/service tự
 * quyết định mã HTTP (400 cho trạng thái lạ, 409 cho chuyển không hợp lệ).
 */
export const transitionOrderStatus = (
  from: unknown,
  to: unknown,
): OrderStatusTransitionResult => {
  if (!isOrderStatus(from) || !isOrderStatus(to)) {
    return {
      ok: false,
      code: "unknown-status",
      from: String(from),
      to: String(to),
      message: `Trạng thái đơn không hợp lệ: "${String(from)}" → "${String(to)}".`,
    };
  }

  if (from === to) {
    return { ok: true, status: to, changed: false };
  }

  if (!ORDER_STATUS_TRANSITIONS[from].includes(to)) {
    return {
      ok: false,
      code: "invalid-transition",
      from,
      to,
      message: `Không thể chuyển đơn từ "${from}" sang "${to}".`,
    };
  }

  return { ok: true, status: to, changed: true };
};

/** Bản rút gọn cho UI/service chỉ cần biết có đi được hay không. */
export const canTransitionOrderStatus = (from: unknown, to: unknown): boolean =>
  transitionOrderStatus(from, to).ok;
