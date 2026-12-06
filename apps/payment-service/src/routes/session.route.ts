import { Hono } from "hono";
import stripe from "../utils/stripe";
import { shouldBeUser, type AppEnv } from "../middleware/authMiddleware";
import { CartItemsType, VoucherValidationType } from "@repo/types";
import { getStripeProductPrice } from "../utils/stripeProduct";
import { publishOrderForSession } from "../utils/orderFromSession";

const sessionRoute = new Hono<AppEnv>();

const ORDER_SERVICE_URL =
  process.env.ORDER_SERVICE_URL ?? "http://localhost:8001";
const CURRENCY = "usd";

/**
 * Tạo coupon Stripe cho voucher đã được order-service xác thực.
 *
 * - Voucher % không giới hạn: dùng coupon percent_off.
 * - Voucher số tiền cố định hoặc % có mức giảm tối đa: dùng amount_off đúng
 *   số tiền đã tính để không vượt trần giảm.
 *
 * Id coupon dựng từ mã + giá trị để tái sử dụng giữa các phiên.
 */
const ensureVoucherCoupon = async (validation: VoucherValidationType) => {
  const { voucher, discountAmount } = validation;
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

  // Voucher được xác thực lại ở server trước khi áp vào phiên Stripe,
  // không tin số tiền do client gửi lên.
  let voucherCouponId: string | undefined;
  let appliedVoucherCode: string | undefined;

  if (voucherCode) {
    const authorization = c.req.header("authorization");
    const validationRes = await fetch(`${ORDER_SERVICE_URL}/vouchers/validate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authorization ? { Authorization: authorization } : {}),
      },
      body: JSON.stringify({
        code: voucherCode,
        subtotal: subtotalCents / 100,
      }),
    });

    const validation = (await validationRes.json().catch(() => null)) as
      | (VoucherValidationType & { message?: string })
      | null;

    if (!validationRes.ok || !validation) {
      return c.json(
        { error: validation?.message ?? "Mã giảm giá không hợp lệ!" },
        400,
      );
    }

    voucherCouponId = await ensureVoucherCoupon(validation);
    appliedVoucherCode = validation.voucher.code;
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
      ...(appliedVoucherCode
        ? { metadata: { voucherCode: appliedVoucherCode } }
        : {}),

      return_url: `${process.env.STOREFRONT_URL ?? "http://localhost:3002"}/return?session_id={CHECKOUT_SESSION_ID}`,
    });

    return c.json({
      clientSecret: session.client_secret,
    });
  } catch (error) {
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
