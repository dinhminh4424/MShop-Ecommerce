/**
 * State machine trạng thái GIAO HÀNG, tách riêng khỏi trạng thái thanh toán
 * (`order-status.ts`).
 *
 * Vì sao tách: một đơn có thể đã giao xong mới bị hoàn tiền. Nếu nhồi chung
 * một enum thì `success` vừa phải đi tới `shipped` vừa phải đi tới `refunded`,
 * không biểu diễn được "giao rồi mới hoàn".
 *
 * Luồng: pending → processing → shipped → delivered.
 * Huỷ giao chỉ được trước khi hàng rời kho (pending/processing).
 *
 * Module này cố ý không import mongoose để dùng được ở client/server và test
 * thuần mà không cần kết nối DB.
 */

export const FULFILLMENT_STATUSES = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;

export type FulfillmentStatus = (typeof FULFILLMENT_STATUSES)[number];

/**
 * Bảng chuyển trạng thái hợp lệ. Chuyển sang chính nó là no-op (idempotent),
 * nhờ vậy bấm lặp/retry không sinh lỗi.
 */
export const FULFILLMENT_TRANSITIONS: Record<
  FulfillmentStatus,
  readonly FulfillmentStatus[]
> = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export const isFulfillmentStatus = (
  value: unknown,
): value is FulfillmentStatus =>
  typeof value === "string" &&
  (FULFILLMENT_STATUSES as readonly string[]).includes(value);

/**
 * Đơn cũ chưa có `fulfillmentStatus` được coi là đang chờ xử lý; giá trị lạ
 * cũng quy về `pending` để UI không vỡ.
 */
export const normalizeFulfillmentStatus = (
  value: unknown,
): FulfillmentStatus => (isFulfillmentStatus(value) ? value : "pending");

export const isTerminalFulfillmentStatus = (
  status: FulfillmentStatus,
): boolean => FULFILLMENT_TRANSITIONS[status].length === 0;

export type FulfillmentTransitionResult =
  | {
      ok: true;
      status: FulfillmentStatus;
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
 * Kiểm tra một lần chuyển trạng thái giao hàng. Không bao giờ throw để router
 * tự quyết định mã HTTP (400 cho trạng thái lạ, 409 cho chuyển không hợp lệ).
 */
export const transitionFulfillmentStatus = (
  from: unknown,
  to: unknown,
): FulfillmentTransitionResult => {
  if (!isFulfillmentStatus(from) || !isFulfillmentStatus(to)) {
    return {
      ok: false,
      code: "unknown-status",
      from: String(from),
      to: String(to),
      message: `Trạng thái giao hàng không hợp lệ: "${String(from)}" → "${String(to)}".`,
    };
  }

  if (from === to) {
    return { ok: true, status: to, changed: false };
  }

  if (!FULFILLMENT_TRANSITIONS[from].includes(to)) {
    return {
      ok: false,
      code: "invalid-transition",
      from,
      to,
      message: `Không thể chuyển giao hàng từ "${from}" sang "${to}".`,
    };
  }

  return { ok: true, status: to, changed: true };
};

/** Bản rút gọn cho UI/service chỉ cần biết có đi được hay không. */
export const canTransitionFulfillmentStatus = (
  from: unknown,
  to: unknown,
): boolean => transitionFulfillmentStatus(from, to).ok;

/**
 * Hoàn tiền trước khi hàng rời kho thì huỷ luôn việc giao hàng. Đơn đã
 * shipped/delivered giữ nguyên trạng thái giao — xử lý hàng hoàn về là quy
 * trình RMA riêng.
 */
export const fulfillmentAfterRefund = (
  current: unknown,
): { status: FulfillmentStatus; changed: boolean } => {
  const status = normalizeFulfillmentStatus(current);

  if (status === "pending" || status === "processing") {
    return { status: "cancelled", changed: true };
  }

  return { status, changed: false };
};
