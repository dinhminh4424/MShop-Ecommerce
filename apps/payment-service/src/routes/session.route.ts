import { Hono } from "hono";
import stripe from "../utils/stripe";
import { shouldBeUser, type AppEnv } from "../middleware/authMiddleware";
import { CartItemsType } from "@repo/types";
import { getStripeProductPrice } from "../utils/stripeProduct";

const sessionRoute = new Hono<AppEnv>();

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

sessionRoute.get("/:session_id", async (e) => {
  const session_id = e.req.param("session_id");

  const session = await stripe.checkout.sessions.retrieve(
    session_id as string,
    {
      expand: ["line_items"],
    },
  );

  console.log("session: ", session);

  return e.json({
    status: session.status,
    paymentStatus: session.payment_status,
  });
});

export default sessionRoute;
