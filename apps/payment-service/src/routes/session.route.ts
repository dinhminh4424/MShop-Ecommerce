import { Hono } from "hono";
import stripe from "../utils/stripe";
import { shouldBeUser, type AppEnv } from "../middleware/authMiddleware";
import { CartItemsType, VoucherHoldType } from "@repo/types";
import { getStripeProductPrice } from "../utils/stripeProduct";
import { publishOrderForSession } from "../utils/orderFromSession";

const sessionRoute = new Hono<AppEnv>();

const ORDER_SERVICE_URL =
  process.env.ORDER_SERVICE_URL ?? "http://localhost:8001";
const PRODUCT_SERVICE_URL =
  process.env.PRODUCT_SERVICE_URL ?? "http://localhost:8000";
const CURRENCY = "usd";

const postOrderService = (
  path: string,
  authorization: string | undefined,
  body: unknown,
) =>
  fetch(`${ORDER_SERVICE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(authorization ? { Authorization: authorization } : {}),
    },
    body: JSON.stringify(body),
  });

/**
 * Kiểm tra tồn kho trước khi giữ voucher và mở phiên Stripe.
 * Trả về thông báo lỗi nếu thiếu hàng, null nếu đủ.
 */
const checkCartStock = async (
  cart: CartItemsType,
  authorization: string | undefined,
) => {
  const items = cart.map((item) => ({
    productId: Number(item.id),
    quantity: Number(item.quantity) || 0,
  }));

  const res = await fetch(`${PRODUCT_SERVICE_URL}/products/stock/check`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(authorization ? { Authorization: authorization } : {}),
    },
    body: JSON.stringify({ items }),
  });

  if (res.ok) return null;

  const body = (await res.json().catch(() => null)) as {
    message?: string;
  } | null;

  return body?.message || "Không đủ hàng trong kho!";
};

/** Trả lại lượt voucher đã giữ nếu bước sau thất bại (best effort). */
const releaseVoucherHold = async (
  holdId: string,
  authorization: string | undefined,
) => {
  try {
    await postOrderService("/vouchers/release", authorization, { holdId });
  } catch (error) {
    console.error("Failed to release voucher hold:", error);
  }
};

/**
 * Tạo coupon Stripe cho voucher đã được order-service xác thực.
 *
 * - Voucher % không giới hạn: dùng coupon percent_off.
 * - Voucher số tiền cố định hoặc % có mức giảm tối đa: dùng amount_off đúng
 *   số tiền đã tính để không vượt trần giảm.
 *
 * Id coupon dựng từ mã + giá trị để tái sử dụng giữa các phiên.
 */
const ensureVoucherCoupon = async (hold: VoucherHoldType) => {
  const { voucher, discountAmount } = hold;
  const discountCents = Math.max(Math.round(discountAmount * 100), 1);
  const usePercent =
    voucher.discountType === "percent" && voucher.maxDiscountAmount <= 0;
  const valueKey = usePercent
    ? `p${String(voucher.discountValue).replace(".", "_")}`
    : `a${discountCents}`;
  const couponId = `voucher_${voucher.code}_${valueKey}`;

  try {
    await stripe.coupons.retrieve(couponId);
  } catch {
    await stripe.coupons.create({
      id: couponId,
      duration: "once",
      name: `Voucher ${voucher.code}`,
      ...(usePercent
        ? { percent_off: voucher.discountValue }
        : { amount_off: discountCents, currency: CURRENCY }),
      metadata: { voucherCode: voucher.code },
    });
  }

  return couponId;
};

sessionRoute.post("/create-checkout-session", shouldBeUser, async (c) => {
  const {
    cart,
    voucherCode,
  }: { cart: CartItemsType; voucherCode?: string } = await c.req.json();

  const userId = c.get("userId");

  const pricedItems = await Promise.all(
    cart.map(async (item) => {
      const unitAmount = (await getStripeProductPrice(item.id)) as number;

      // Ảnh theo màu khách chọn, không có thì lấy ảnh đầu tiên
      const images = (item.images ?? {}) as Record<string, string>;
      const image = images[item.selectedColor] ?? Object.values(images)[0];

      return {
        unitAmount,
        quantity: item.quantity,
        lineItem: {
          price_data: {
            currency: CURRENCY,
            product_data: {
              name: item.name,
              // Stripe không lưu size/màu, nên đính vào metadata để webhook
              // dựng lại đúng thuộc tính sản phẩm khi tạo đơn
              metadata: {
                productId: String(item.id),
                size: item.selectedSize ?? "",
                color: item.selectedColor ?? "",
                image: image ?? "",
              },
            },
            unit_amount: unitAmount,
          },
          quantity: item.quantity,
        },
      };
    }),
  );

  const lineItems = pricedItems.map((priced) => priced.lineItem);
  const subtotalCents = pricedItems.reduce(
    (sum, priced) => sum + (Number(priced.unitAmount) || 0) * priced.quantity,
    0,
  );

  const authorization = c.req.header("authorization");

  // Hết hàng thì dừng trước khi giữ lượt voucher / tạo phiên Stripe.
  const stockError = await checkCartStock(cart, authorization);

  if (stockError) {
    return c.json({ error: stockError }, 409);
  }

  // Voucher được xác thực và giữ lượt ở server trước khi áp vào phiên Stripe,
  // không tin số tiền do client gửi lên. Lượt giữ được trả lại nếu tạo phiên
  // thất bại và được tiêu thụ khi đơn được tạo từ payment.successful.
  let voucherCouponId: string | undefined;
  let voucherHold: VoucherHoldType | undefined;

  if (voucherCode) {
    const holdRes = await postOrderService("/vouchers/hold", authorization, {
      code: voucherCode,
      subtotal: subtotalCents / 100,
    });

    const hold = (await holdRes.json().catch(() => null)) as
      | (VoucherHoldType & { message?: string })
      | null;

    if (!holdRes.ok || !hold) {
      return c.json(
        { error: hold?.message ?? "Mã giảm giá không hợp lệ!" },
        400,
      );
    }

    voucherHold = hold;

    try {
      voucherCouponId = await ensureVoucherCoupon(hold);
    } catch (error) {
      console.error("Failed to create voucher coupon:", error);
      await releaseVoucherHold(hold.holdId, authorization);

      return c.json(
        { error: "Không tạo được mã giảm giá trên Stripe!" },
        500,
      );
    }
  }

  try {
    const session = await stripe.checkout.sessions.create({
      ui_mode: "custom",
      client_reference_id: userId,

      line_items: lineItems,

      mode: "payment",

      ...(voucherCouponId
        ? { discounts: [{ coupon: voucherCouponId }] }
        : {}),
      ...(voucherHold
        ? {
            metadata: {
              voucherCode: voucherHold.voucher.code,
              voucherHoldId: voucherHold.holdId,
            },
          }
        : {}),

      return_url: `${process.env.STOREFRONT_URL ?? "http://localhost:3002"}/return?session_id={CHECKOUT_SESSION_ID}`,
    });

    return c.json({
      clientSecret: session.client_secret,
    });
  } catch (error) {
    if (voucherHold) {
      await releaseVoucherHold(voucherHold.holdId, authorization);
    }

    console.error(error);
    return c.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to create checkout session",
      },
      500,
    );
  }
});

sessionRoute.get("/:session_id", async (e) => {
  const session_id = e.req.param("session_id");

  try {
    const session = await stripe.checkout.sessions.retrieve(
      session_id as string,
    );

    // Local không có URL công khai nên Stripe không gọi được webhook; khi trình
    // duyệt quay về trang /return thì chốt đơn luôn tại đây. Gọi lặp lại (F5,
    // webhook đến sau) vẫn chỉ tạo 1 đơn nhờ unique paymentSessionId.
    if (session.status === "complete" && session.payment_status === "paid") {
      await publishOrderForSession(session);
    }

    return e.json({
      status: session.status,
      paymentStatus: session.payment_status,
    });
  } catch (error) {
    console.error("Failed to read checkout session:", error);

    return e.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to read session",
      },
      500,
    );
  }
});

export default sessionRoute;
