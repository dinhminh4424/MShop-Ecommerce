import { Hono } from "hono";
import { shouldBeAdmin, type AppEnv } from "../middleware/authMiddleware.js";
import { RefundError, refundCheckoutSession } from "../utils/refund.js";

const refundRoute = new Hono<AppEnv>();

/**
 * POST /refunds — admin hoàn tiền một đơn đã thanh toán.
 *
 * order-service gọi endpoint này (chuyển tiếp token admin) trước khi ghi
 * trạng thái `refunded`, nhờ vậy trạng thái chỉ đổi khi tiền đã thực sự được
 * hoàn ở Stripe.
 */
refundRoute.post("/", shouldBeAdmin, async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    orderId?: unknown;
    paymentSessionId?: unknown;
  } | null;

  const orderId = typeof body?.orderId === "string" ? body.orderId.trim() : "";
  const paymentSessionId =
    typeof body?.paymentSessionId === "string"
      ? body.paymentSessionId.trim()
      : "";

  if (!orderId || !paymentSessionId) {
    return c.json({ message: "Thiếu orderId hoặc paymentSessionId!" }, 400);
  }

  try {
    const result = await refundCheckoutSession({
      orderId,
      sessionId: paymentSessionId,
    });

    return c.json(result);
  } catch (error) {
    if (error instanceof RefundError) {
      return c.json(
        { message: error.message },
        error.statusCode === 409 ? 409 : 502,
      );
    }

    console.error("Failed to refund checkout session:", error);

    return c.json({ message: "Không hoàn được tiền trên Stripe!" }, 502);
  }
});

export default refundRoute;
