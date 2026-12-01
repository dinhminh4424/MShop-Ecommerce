import { Hono } from "hono";
import Stripe from "stripe";
import stripe from "../utils/stripe";
import { publishOrderForSession } from "../utils/orderFromSession";

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET as string;

const webhookRoute = new Hono();

webhookRoute.post("/stripe", async (c) => {
  const body = await c.req.text();
  const signature = c.req.header("stripe-signature");

  if (!signature) {
    return c.json({ error: "Missing Stripe signature" }, 400);
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (error) {
    console.error("Webhook signature verification failed:", error);

    return c.json({ error: "Webhook verification failed" }, 400);
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;

        console.log("PAYMENT SUCCESS:", session.id);

        await publishOrderForSession(session);

        break;
      }

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return c.json({ received: true });
  } catch (error) {
    console.error("Webhook processing error:", error);

    return c.json({ error: "Webhook processing failed" }, 500);
  }
});

export default webhookRoute;
