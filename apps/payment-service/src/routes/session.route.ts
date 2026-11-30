import { Hono } from "hono";
import { randomUUID } from "node:crypto";
import stripe from "../utils/stripe";
import { shouldBeUser, type AppEnv } from "../middleware/authMiddleware";
import {
  CartItemsType,
  ShippingFormInput,
  ShippingFormSchema,
} from "@repo/types";
import { getStripeProductPrice } from "../utils/stripeProduct";
import { producer } from "../utils/kafka";

const sessionRoute = new Hono<AppEnv>();

/** Giá sản phẩm lấy từ product-service — không tin giá client gửi lên. */
const PRODUCT_SERVICE_URL =
  process.env.PRODUCT_SERVICE_URL ?? "http://localhost:8000";

const LOCAL_PAYMENT_METHODS = ["card", "bank_transfer", "cod"] as const;
type LocalPaymentMethod = (typeof LOCAL_PAYMENT_METHODS)[number];

type LocalSession = {
  status: "complete";
  /** COD thì chưa thu tiền; thẻ/chuyển khoản coi như đã thanh toán. */
  paymentStatus: "paid" | "no_payment_required";
  method: LocalPaymentMethod;
  amount: number;
  userId: string;
  createdAt: number;
};

/**
 * Phiên thanh toán chạy local (không qua Stripe).
 * Chỉ sống trong bộ nhớ service, đủ để trang /return đọc lại kết quả.
 */
const localSessions = new Map<string, LocalSession>();

const isLocalMethod = (value: unknown): value is LocalPaymentMethod =>
  typeof value === "string" &&
  (LOCAL_PAYMENT_METHODS as readonly string[]).includes(value);

/** Giá 1 sản phẩm quy ra cents (Stripe tính theo minor units). */
const getUnitAmount = async (productId: number) => {
  const res = await fetch(`${PRODUCT_SERVICE_URL}/products/${productId}`);

  if (!res.ok) {
    throw new Error(`Product ${productId} is not available`);
  }

  const { product } = (await res.json()) as {
    product?: { price?: string | number };
  };
  const price = Number(product?.price);

  if (!Number.isFinite(price) || price <= 0) {
    throw new Error(`Product ${productId} has an invalid price`);
  }

  return Math.round(price * 100);
};

sessionRoute.post("/create-checkout-session", shouldBeUser, async (c) => {
  const { cart }: { cart: CartItemsType } = await c.req.json();

  const userId = c.get("userId");

  const lineItems = await Promise.all(
    cart.map(async (item) => {
      const unitAmount = await getStripeProductPrice(item.id);

      return {
        price_data: {
          currency: "usd",
          product_data: {
            name: item.name,
          },
          unit_amount: unitAmount as number,
        },
        quantity: item.quantity,
      };
    }),
  );
  try {
    const session = await stripe.checkout.sessions.create({
      ui_mode: "custom",
      client_reference_id: userId,

      line_items: lineItems,

      mode: "payment",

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

/**
 * Thanh toán local: người dùng chọn phương thức rồi tự nhập thông tin.
 * Không có cổng thanh toán nào được gọi; service tính tiền từ product-service,
 * phát sự kiện payment.successful để order-service tạo đơn như luồng Stripe.
 */
sessionRoute.post("/local-checkout", shouldBeUser, async (c) => {
  try {
    const body = await c.req.json<{
      cart?: CartItemsType;
      shippingForm?: ShippingFormInput;
      method?: unknown;
      /** Chỉ nhận 4 số cuối — không bao giờ nhận/ghi lại toàn bộ số thẻ. */
      card?: { brand?: string; last4?: string };
    }>();

    if (!Array.isArray(body.cart) || body.cart.length === 0) {
      return c.json({ error: "Your cart is empty" }, 400);
    }

    if (!isLocalMethod(body.method)) {
      return c.json({ error: "Unsupported payment method" }, 400);
    }

    const shipping = ShippingFormSchema.safeParse(body.shippingForm);

    if (!shipping.success) {
      return c.json(
        {
          error:
            shipping.error.issues[0]?.message ?? "Invalid shipping information",
        },
        400,
      );
    }

    if (body.method === "card" && !/^\d{4}$/.test(body.card?.last4 ?? "")) {
      return c.json({ error: "Card information is invalid" }, 400);
    }

    const items = await Promise.all(
      body.cart.map(async (item) => ({
        name: item.name,
        quantity: Number(item.quantity),
        unitAmount: await getUnitAmount(item.id),
      })),
    );

    if (
      items.some(
        (item) => !Number.isInteger(item.quantity) || item.quantity < 1,
      )
    ) {
      return c.json({ error: "Invalid item quantity" }, 400);
    }

    const amount = items.reduce(
      (total, item) => total + item.unitAmount * item.quantity,
      0,
    );
    const userId = c.get("userId");

    // order-service tạo đơn từ topic này (giống webhook checkout.session.completed)
    await producer.send("payment.successful", {
      value: {
        userId,
        email: shipping.data.email,
        amount,
        status: "success",
        products: items.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          price: item.unitAmount,
        })),
        shippingAddress: `${shipping.data.address}, ${shipping.data.city}`,
      },
    });

    const sessionId = `local_${randomUUID()}`;
    const paymentStatus =
      body.method === "cod" ? "no_payment_required" : "paid";

    localSessions.set(sessionId, {
      status: "complete",
      paymentStatus,
      method: body.method,
      amount,
      userId,
      createdAt: Date.now(),
    });

    console.log(
      `LOCAL PAYMENT: ${sessionId} | user ${userId} | ${body.method} | ${amount} cents`,
    );

    return c.json({
      sessionId,
      status: "complete",
      paymentStatus,
      method: body.method,
      amount,
    });
  } catch (error) {
    console.error("Local checkout error:", error);

    return c.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to place the order",
      },
      500,
    );
  }
});

sessionRoute.get("/:session_id", async (e) => {
  const session_id = e.req.param("session_id") as string;

  const local = localSessions.get(session_id);

  if (local) {
    return e.json({
      status: local.status,
      paymentStatus: local.paymentStatus,
      method: local.method,
      amount: local.amount,
    });
  }

  const session = await stripe.checkout.sessions.retrieve(session_id, {
    expand: ["line_items"],
  });

  console.log("session: ", session);

  return e.json({
    status: session.status,
    paymentStatus: session.payment_status,
  });
});

export default sessionRoute;
