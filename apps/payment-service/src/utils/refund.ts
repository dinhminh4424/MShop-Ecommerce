import Stripe from "stripe";
import stripe from "./stripe.js";

/** Lỗi nghiệp vụ của thao tác hoàn tiền, route đổi thành mã HTTP tương ứng. */
export class RefundError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "RefundError";
    this.statusCode = statusCode;
  }
}

export type RefundResult = {
  refundId: string;
  /** Số tiền đã hoàn, tính bằng cent. */
  amount: number;
  currency: string;
  status: string | null;
};

const toResult = (refund: Stripe.Refund): RefundResult => ({
  refundId: refund.id,
  amount: refund.amount,
  currency: refund.currency,
  status: refund.status,
});

const paymentIntentIdOf = (session: Stripe.Checkout.Session) => {
  const paymentIntent = session.payment_intent;

  return typeof paymentIntent === "string"
    ? paymentIntent
    : (paymentIntent?.id ?? null);
};

/** Refund đã tạo trước đó cho payment intent (nếu có). */
const findExistingRefund = async (paymentIntentId: string) => {
  const refunds = await stripe.refunds.list({
    payment_intent: paymentIntentId,
    limit: 1,
  });

  return refunds.data[0] ?? null;
};

/**
 * Hoàn toàn bộ số tiền của một Checkout Session đã thanh toán.
 *
 * - Số tiền lấy từ Stripe (amount_total), không tin body do client gửi.
 * - `idempotencyKey` theo orderId nên bấm 2 lần/retry không tạo 2 lần hoàn.
 * - Nếu lần trước đã hoàn xong (Stripe báo `charge_already_refunded`), trả về
 *   refund cũ thay vì báo lỗi để thao tác lặp vẫn thành công.
 */
export const refundCheckoutSession = async ({
  orderId,
  sessionId,
}: {
  orderId: string;
  sessionId: string;
}): Promise<RefundResult> => {
  const session = await stripe.checkout.sessions.retrieve(sessionId);

  if (session.payment_status !== "paid") {
    throw new RefundError(
      409,
      "Phiên thanh toán chưa được trả tiền nên không thể hoàn!",
    );
  }

  const paymentIntentId = paymentIntentIdOf(session);

  if (!paymentIntentId) {
    throw new RefundError(
      409,
      "Phiên thanh toán không có payment intent nên không thể hoàn!",
    );
  }

  try {
    const refund = await stripe.refunds.create(
      {
        payment_intent: paymentIntentId,
        reason: "requested_by_customer",
      },
      { idempotencyKey: `refund_${orderId}` },
    );

    return toResult(refund);
  } catch (error) {
    const isAlreadyRefunded =
      error instanceof Stripe.errors.StripeError &&
      error.code === "charge_already_refunded";

    if (isAlreadyRefunded) {
      const existing = await findExistingRefund(paymentIntentId).catch(
        () => null,
      );

      // Chỉ coi là thành công khi refund cũ đã hoàn đủ số tiền của phiên.
      if (
        existing &&
        existing.status !== "failed" &&
        existing.status !== "canceled" &&
        existing.amount === session.amount_total
      ) {
        return toResult(existing);
      }
    }

    if (error instanceof Stripe.errors.StripeError) {
      throw new RefundError(502, `Stripe từ chối hoàn tiền: ${error.message}`);
    }

    throw error;
  }
};
