import { OrderStatusError } from "./order-errors";

const PAYMENT_SERVICE_URL =
  process.env.PAYMENT_SERVICE_URL ?? "http://localhost:8002";

/** Điều kiện tối thiểu để gọi Stripe hoàn tiền cho một đơn. */
export type RefundableOrder = {
  status: string;
  paymentSessionId?: string | null;
  amount?: number | null;
};

export type RefundInfo = {
  refundId: string;
  /** Số tiền Stripe đã hoàn, tính bằng cent. */
  amount: number;
};

/**
 * Chặn các đơn không thể hoàn tiền trước khi gọi sang payment-service:
 * - Chỉ đơn đã thanh toán (`success`) mới có tiền để hoàn.
 * - Đơn cũ/đơn không qua Stripe không có `paymentSessionId` nên không hoàn được.
 */
export function assertRefundable(
  order: RefundableOrder,
): asserts order is RefundableOrder & { paymentSessionId: string } {
  if (order.status !== "success") {
    throw new OrderStatusError(409, "Chỉ hoàn tiền được đơn đã thanh toán!");
  }

  if (!order.paymentSessionId) {
    throw new OrderStatusError(
      409,
      "Đơn hàng không có phiên thanh toán nên không thể hoàn tiền trên Stripe!",
    );
  }
}

/**
 * Gọi payment-service hoàn tiền trên Stripe. Chỉ chuyển trạng thái đơn sang
 * `refunded` sau khi hàm này thành công, để không có chuyện "đã hoàn" mà tiền
 * vẫn nằm ở cổng thanh toán.
 *
 * Bearer token của admin được chuyển tiếp nguyên trạng; endpoint bên
 * payment-service tự kiểm tra quyền admin.
 */
export const requestStripeRefund = async ({
  orderId,
  paymentSessionId,
  authorization,
}: {
  orderId: string;
  paymentSessionId: string;
  authorization?: string;
}): Promise<RefundInfo> => {
  let res: Response;

  try {
    res = await fetch(`${PAYMENT_SERVICE_URL}/refunds`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authorization ? { Authorization: authorization } : {}),
      },
      body: JSON.stringify({ orderId, paymentSessionId }),
    });
  } catch (error) {
    console.log("STRIPE REFUND REQUEST ERROR:", error);

    throw new OrderStatusError(
      502,
      "Không gọi được payment-service để hoàn tiền!",
    );
  }

  const body = (await res.json().catch(() => null)) as {
    refundId?: unknown;
    amount?: unknown;
    message?: unknown;
  } | null;

  if (!res.ok) {
    const message =
      typeof body?.message === "string"
        ? body.message
        : "Hoàn tiền trên Stripe thất bại!";

    throw new OrderStatusError(
      res.status === 409 ? 409 : res.status === 400 ? 400 : 502,
      message,
    );
  }

  const refundId = typeof body?.refundId === "string" ? body.refundId : "";

  if (!refundId) {
    throw new OrderStatusError(502, "Stripe không trả về mã hoàn tiền!");
  }

  return {
    refundId,
    amount: Number(body?.amount) || 0,
  };
};
