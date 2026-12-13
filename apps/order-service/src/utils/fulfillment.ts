import {
  Order,
  normalizeFulfillmentStatus,
  transitionFulfillmentStatus,
} from "@repo/order-db";
import { producer } from "./kafka";

/** Lỗi nghiệp vụ của thao tác giao hàng, router đổi thành mã HTTP tương ứng. */
export class FulfillmentError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "FulfillmentError";
    this.statusCode = statusCode;
  }
}

// findById với id sai định dạng sẽ ném CastError; chặn trước để trả 404 gọn.
const ORDER_ID_PATTERN = /^[a-f\d]{24}$/i;

/** Chuẩn hoá text tự do từ body: trim + cắt độ dài để không nhét rác vào DB. */
const cleanText = (value: unknown, maxLength: number) =>
  typeof value === "string" ? value.trim().slice(0, maxLength) : "";

type ChangeFulfillmentInput = {
  orderId: string;
  /** Trạng thái đích, để `unknown` vì đến từ body HTTP chưa tin được. */
  nextStatus: unknown;
  actorId?: string;
  trackingNumber?: unknown;
  carrier?: unknown;
  note?: unknown;
};

/**
 * Chuyển trạng thái giao hàng theo state machine riêng (`order-fulfillment-status`).
 *
 * - Chỉ đơn đã thanh toán (`success`) mới được xử lý giao; đơn hoàn tiền/huỷ
 *   không đi tiếp được.
 * - Chuyển không hợp lệ → 409, trạng thái lạ → 400; chuyển sang chính nó là no-op.
 * - Ghi `fulfillmentHistory`, mốc `shippedAt`/`deliveredAt`, mã vận đơn.
 * - Phát `order.fulfillment.changed` để email-service báo khách (chỉ các bước
 *   processing/shipped/delivered; huỷ giao không gửi mail).
 */
export const changeFulfillmentStatus = async ({
  orderId,
  nextStatus,
  actorId,
  trackingNumber,
  carrier,
  note,
}: ChangeFulfillmentInput) => {
  if (!ORDER_ID_PATTERN.test(orderId)) {
    throw new FulfillmentError(404, "Không tìm thấy đơn hàng!");
  }

  const order = await Order.findById(orderId);

  if (!order) {
    throw new FulfillmentError(404, "Không tìm thấy đơn hàng!");
  }

  if (order.status !== "success") {
    throw new FulfillmentError(
      409,
      "Chỉ đơn đã thanh toán mới xử lý được giao hàng!",
    );
  }

  const result = transitionFulfillmentStatus(
    normalizeFulfillmentStatus(order.fulfillmentStatus),
    nextStatus,
  );

  if (!result.ok) {
    throw new FulfillmentError(
      result.code === "unknown-status" ? 400 : 409,
      result.message,
    );
  }

  // Bấm lặp/retry cùng một bước không ghi thêm lịch sử.
  if (!result.changed) {
    return { order, changed: false };
  }

  const trimmedTracking = cleanText(trackingNumber, 120);
  const trimmedCarrier = cleanText(carrier, 60);
  const trimmedNote = cleanText(note, 300);
  const now = new Date();

  // Compare-and-set trên trạng thái cũ: hai admin bấm cùng lúc thì chỉ một
  // request thắng. Đơn cũ chưa có field thì so khớp với null/không tồn tại.
  const statusFilter = order.fulfillmentStatus
    ? { fulfillmentStatus: order.fulfillmentStatus }
    : {
        $or: [
          { fulfillmentStatus: { $exists: false } },
          { fulfillmentStatus: null },
        ],
      };

  const { modifiedCount } = await Order.updateOne(
    { _id: order._id, ...statusFilter },
    {
      $set: {
        fulfillmentStatus: result.status,
        ...(trimmedTracking ? { trackingNumber: trimmedTracking } : {}),
        ...(trimmedCarrier ? { carrier: trimmedCarrier } : {}),
        ...(result.status === "shipped" ? { shippedAt: now } : {}),
        ...(result.status === "delivered" ? { deliveredAt: now } : {}),
      },
      $push: {
        fulfillmentHistory: {
          status: result.status,
          at: now,
          ...(actorId ? { by: actorId } : {}),
          ...(trimmedNote ? { note: trimmedNote } : {}),
        },
      },
    },
  );

  if (modifiedCount === 0) {
    throw new FulfillmentError(
      409,
      "Đơn hàng vừa được thay đổi ở thao tác khác, vui lòng tải lại!",
    );
  }

  if (
    result.status === "processing" ||
    result.status === "shipped" ||
    result.status === "delivered"
  ) {
    try {
      await producer.send("order.fulfillment.changed", {
        value: {
          orderId: String(order._id),
          email: order.email,
          fulfillmentStatus: result.status,
          trackingNumber: trimmedTracking || order.trackingNumber || "",
          carrier: trimmedCarrier || order.carrier || "",
          shippingAddress: order.shippingAddress,
        },
      });
    } catch (error) {
      // Trạng thái đã ghi; lỗi Kafka chỉ làm thiếu email, không hỏng request.
      console.log("FULFILLMENT EVENT ERROR:", error);
    }
  }

  // Đọc lại để response có fulfillmentHistory mới nhất.
  const updated = await Order.findById(order._id);

  return { order: updated ?? order, changed: true };
};
