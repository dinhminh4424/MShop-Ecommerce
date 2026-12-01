import { Hono } from "hono";
import stripe from "../utils/stripe";
import { shouldBeUser, type AppEnv } from "../middleware/authMiddleware";
import { CartItemsType } from "@repo/types";
import { getStripeProductPrice } from "../utils/stripeProduct";
import { publishOrderForSession } from "../utils/orderFromSession";

const sessionRoute = new Hono<AppEnv>();

sessionRoute.post("/create-checkout-session", shouldBeUser, async (c) => {
  const { cart }: { cart: CartItemsType } = await c.req.json();

  const userId = c.get("userId");

  const lineItems = await Promise.all(
    cart.map(async (item) => {
      const unitAmount = await getStripeProductPrice(item.id);

      // Ảnh theo màu khách chọn, không có thì lấy ảnh đầu tiên
      const images = (item.images ?? {}) as Record<string, string>;
      const image = images[item.selectedColor] ?? Object.values(images)[0];

      return {
        price_data: {
          currency: "usd",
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
