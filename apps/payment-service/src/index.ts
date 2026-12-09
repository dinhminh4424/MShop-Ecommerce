import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";

import { attachAuth, type AppEnv } from "./middleware/authMiddleware.js";
import refundRoute from "./routes/refund.route.js";
import sessionRoute from "./routes/session.route.js";
import webhookRoute from "./routes/webhooks.route.js";
import { consumer, producer } from "./utils/kafka.js";
import { runKafkaSubscriptions } from "./utils/subscriptions.js";

const app = new Hono<AppEnv>();

const ALLOWED_ORIGINS = (
  process.env.ALLOWED_ORIGINS ?? "http://localhost:3002,http://localhost:3003"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use("*", attachAuth);
app.use("*", cors({ origin: ALLOWED_ORIGINS }));

app.get("/health", (c) => {
  return c.json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: Date.now(),
  });
});

app.route("/sessions", sessionRoute);
app.route("/refunds", refundRoute);
app.route("/webhooks", webhookRoute);

const start = async () => {
  try {
    await Promise.all([producer.connect(), consumer.connect()]);

    await runKafkaSubscriptions();
    await consumer.run();

    serve(
      {
        fetch: app.fetch,
        port: 8002,
      },
      (info) => {
        console.log(`Payment service is running port 8002`);
      },
    );
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};
start();
