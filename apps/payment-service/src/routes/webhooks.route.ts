import { Hono } from "hono";
import Stripe from "stripe";
import stripe from "../utils/stripe";
import { producer } from "../utils/kafka";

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

        const lineItems = await stripe.checkout.sessions.listLineItems(
          session.id,
        );

        console.log("PAYMENT SUCCESS:", session.id);
        console.log("LINE ITEMS:", lineItems.data);

        const shippingDetails =
          session.collected_information?.shipping_details ??
          (session as any).shipping_details;

        const address =
          shippingDetails?.address ?? session.customer_details?.address;

        const shippingAddress = address
          ? [
              address.line1,
              address.line2,
              address.city,
              address.state,
              address.postal_code,
              address.country,
            ]
              .filter(Boolean)
              .join(", ")
          : "";

        // TODO: CREATE ORDER
        await producer.send("payment.successful", {
          value: {
            userId: session.client_reference_id,
            email: session.customer_details?.email,
            amount: session.amount_total,
            status: session.payment_status === "paid" ? "success" : "failed",
            products: lineItems.data.map((item) => ({
              name: item.description,
              quantity: item.quantity,
              price: item.price?.unit_amount,
            })),
            shippingAddress,
          },
        });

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
