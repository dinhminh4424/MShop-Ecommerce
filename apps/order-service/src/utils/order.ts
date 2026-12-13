import {
  Order,
  fulfillmentAfterRefund,
  transitionOrderStatus,
} from "@repo/order-db";
import { OrderType } from "@repo/types";
import { producer } from "./kafka";
import { OrderStatusError } from "./order-errors";
import { assertRefundable, requestStripeRefund } from "./refund";
import { consumeVoucherHold } from "./voucher";

export { OrderStatusError } from "./order-errors";

type PaymentSuccessfulOrder = OrderType & {
  // holdId của lượt voucher đã giữ khi tạo phiên Stripe (nếu có)
  voucherHoldId?: string;
};

export const createOrder = async (order: PaymentSuccessfulOrder) => {
  try {
    const saved = await new Order({
      ...order,
      // Đơn đã trả tiền vào hàng chờ xử lý; đơn lỗi/treo chưa vào luồng giao.
      fulfillmentStatus: order.status === "success" ? "pending" : undefined,
    }).save();

    // Tiêu thụ lượt voucher đã giữ lúc tạo phiên. Khách đã trả tiền nên lỗi ở
    // bước này chỉ ghi log, không được làm hỏng đơn.
    if (order.voucherHoldId) {
      try {
        await consumeVoucherHold({
          holdId: order.voucherHoldId,
          userId: saved.userId ?? "",
          sessionId: saved.paymentSessionId ?? undefined,
          orderId: String(saved._id),
        });
      } catch (error) {
        console.log("VOUCHER CONSUME ERROR:", error);
      }
    }

    // Trừ kho ở product-service; event lặp lại được chống trùng theo
    // (orderId, productId). Khách đã trả tiền nên lỗi Kafka chỉ ghi log.
    const stockItems = (saved.products ?? [])
      .filter((product) => Number(product.productId) > 0)
      .map((product) => ({
        productId: Number(product.productId),
        quantity: Number(product.quantity) || 0,
      }));

    if (stockItems.length > 0 && saved.status === "success") {
      try {
        await producer.send("order.stock", {
          value: { orderId: String(saved._id), items: stockItems },
        });
      } catch (error) {
        console.log("STOCK EVENT ERROR:", error);
      }
    }

    await producer.send("order.created", {
      value: {
        orderId: String(saved._id),
        email: saved.email,
        amount: saved.amount,
        status: saved.status,
        voucherCode: saved.voucherCode ?? "",
        discountAmount: saved.discountAmount ?? 0,
        shippingAddress: saved.shippingAddress,
        products: (saved.products ?? []).map((product) => ({
          name: product.name,
          quantity: product.quantity,
          price: product.price,
          size: product.size ?? "",
          color: product.color ?? "",
        })),
      },
    });
  } catch (error) {
    // Trùng paymentSessionId nghĩa là đơn đã được tạo từ trước (webhook và
    // trang /return cùng chốt một session) → bỏ qua, không phải lỗi.
    if ((error as { code?: number }).code === 11000) {
      console.log("DUPLICATE ORDER, SKIPPED:", order.paymentSessionId);
      return;
    }

    console.log("ERROR: ", error);
    throw error;
  }
};

// findById với id sai định dạng sẽ ném CastError; chặn trước để trả 404 gọn.
const ORDER_ID_PATTERN = /^[a-f\d]{24}$/i;

type ChangeOrderStatusInput = {
  orderId: string;
  /** Trạng thái đích, để `unknown` vì đến từ body HTTP chưa tin được. */
  nextStatus: unknown;
  actorRole: "user" | "admin";
  actorId?: string;
  /** Với khách: id chủ đơn để chặn sửa đơn người khác. */
  ownerId?: string;
  reason?: string;
  /** Bearer token admin, chuyển tiếp sang payment-service khi hoàn tiền. */
  authorization?: string;
};

/**
 * Hoàn tiền Stripe cho một đơn đã thanh toán. Tách riêng để phần chuyển trạng
 * thái không bị rối bởi nhánh gọi HTTP sang payment-service.
 */
const refundPaidOrder = async (
  order: {
    _id: unknown;
    status?: string | null;
    paymentSessionId?: string | null;
  },
  authorization?: string,
) => {
  const target = {
    status: order.status ?? "",
    paymentSessionId: order.paymentSessionId ?? null,
  };

  assertRefundable(target);

  return requestStripeRefund({
    orderId: String(order._id),
    paymentSessionId: target.paymentSessionId,
    authorization,
  });
};

/**
 * Đổi trạng thái đơn theo state machine và ghi lại lịch sử.
 *
 * - Chuyển không hợp lệ → `OrderStatusError` (409), trạng thái lạ → 400.
 * - Chuyển sang chính nó là no-op (idempotent): không lỗi, không ghi lịch sử.
 * - Hoàn tiền (`refunded`) phát `order.stock.restore` để product-service cộng
 *   lại kho đã trừ lúc thanh toán (bên nhận tự chống cộng trùng).
 */
export const changeOrderStatus = async ({
  orderId,
  nextStatus,
  actorRole,
  actorId,
  ownerId,
  reason,
  authorization,
}: ChangeOrderStatusInput) => {
  if (!ORDER_ID_PATTERN.test(orderId)) {
    throw new OrderStatusError(404, "Không tìm thấy đơn hàng!");
  }

  const order = await Order.findById(orderId);

  if (!order) {
    throw new OrderStatusError(404, "Không tìm thấy đơn hàng!");
  }

  // Khách chỉ được đổi trạng thái đơn của chính mình.
  if (actorRole === "user" && (!ownerId || String(order.userId) !== ownerId)) {
    throw new OrderStatusError(
      403,
      "Bạn không có quyền thay đổi đơn hàng này!",
    );
  }

  const result = transitionOrderStatus(order.status, nextStatus);

  if (!result.ok) {
    // Đơn đã trả tiền thì phải hoàn tiền, không được "huỷ" để tiền treo ở
    // cổng thanh toán.
    const message =
      order.status === "success" && nextStatus === "cancelled"
        ? "Đơn đã thanh toán nên không thể huỷ — hãy dùng hoàn tiền."
        : result.message;

    throw new OrderStatusError(
      result.code === "unknown-status" ? 400 : 409,
      message,
    );
  }

  // Bấm lặp (hoặc webhook giao lại) không ghi thêm lịch sử.
  if (!result.changed) {
    return { order, changed: false };
  }

  // Hoàn tiền trên Stripe TRƯỚC khi ghi trạng thái: Stripe từ chối thì đơn giữ
  // nguyên `success` để admin xử lý lại, không có chuyện "đã hoàn" mà tiền vẫn
  // nằm ở cổng thanh toán. Stripe idempotent theo orderId nên retry an toàn.
  const refund =
    result.status === "refunded"
      ? await refundPaidOrder(order, authorization)
      : null;

  // Hoàn tiền trước khi hàng rời kho thì huỷ luôn lượt giao. Đơn đã shipped/
  // delivered giữ nguyên trạng thái giao — thu hồi hàng là quy trình RMA riêng.
  const refundedFulfillment =
    result.status === "refunded"
      ? fulfillmentAfterRefund(order.fulfillmentStatus)
      : null;

  // Compare-and-set trên trạng thái cũ: hai admin bấm cùng lúc thì chỉ một
  // request thắng, tránh ghi hai lần trạng thái/hoàn kho.
  const historyEntry: {
    status: string;
    at: Date;
    by?: string;
    reason?: string;
  } = {
    status: result.status,
    at: new Date(),
    ...(actorId ? { by: actorId } : {}),
    ...(refund
      ? {
          reason: `Stripe refund ${refund.refundId}${reason ? ` — ${reason}` : ""}`,
        }
      : reason
        ? { reason }
        : {}),
  };

  const { modifiedCount } = await Order.updateOne(
    { _id: order._id, status: order.status },
    {
      $set: {
        status: result.status,
        ...(refund
          ? { refundId: refund.refundId, refundedAt: new Date() }
          : {}),
        ...(refundedFulfillment?.changed
          ? { fulfillmentStatus: refundedFulfillment.status }
          : {}),
      },
      $push: {
        statusHistory: historyEntry,
        ...(refundedFulfillment?.changed
          ? {
              fulfillmentHistory: {
                status: refundedFulfillment.status,
                at: new Date(),
                ...(actorId ? { by: actorId } : {}),
                note: "Hoàn tiền trước khi giao hàng",
              },
            }
          : {}),
      },
    },
  );

  if (modifiedCount === 0) {
    // Tiền đã hoàn nhưng đơn bị thao tác khác chen ngang: ghi log để đối soát.
    if (refund) {
      console.log("REFUND WITHOUT STATUS UPDATE:", {
        orderId: String(order._id),
        refundId: refund.refundId,
      });
    }

    throw new OrderStatusError(
      409,
      "Đơn hàng vừa được thay đổi ở thao tác khác, vui lòng tải lại!",
    );
  }

  order.status = result.status;

  if (refund) {
    order.refundId = refund.refundId;
  }

  if (result.status === "refunded") {
    try {
      await producer.send("order.stock.restore", {
        value: { orderId: String(order._id) },
      });
    } catch (error) {
      // Đơn đã được ghi nhận hoàn tiền; lỗi Kafka không được làm hỏng request,
      // kho có thể được cộng lại bằng cách phát lại event.
      console.log("STOCK RESTORE EVENT ERROR:", error);
    }
  }

  // Đọc lại để response có statusHistory mới nhất.
  const updated = await Order.findById(order._id);

  return { order: updated ?? order, changed: true };
};
