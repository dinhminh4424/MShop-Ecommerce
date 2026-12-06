import Fastify from "fastify";
import { shouldBeUser } from "./middleware/authMiddleware.js";
import { connectOrderDB } from "@repo/order-db";
import { orderRoute } from "./routers/order.js";
import { voucherRoute } from "./routers/voucher.js";
import { consumer, producer } from "./utils/kafka.js";
import { runKafkaSubscriptions } from "./utils/subscriptions.js";

const fastify = Fastify({
  logger: true,
});

fastify.get("/health", async (request, reply) => {
  return reply.status(200).send({
    status: "ok",
    uptime: process.uptime(),
    timestamp: Date.now(),
  });
});

fastify.get("/test", { preHandler: shouldBeUser }, async (request, reply) => {
  return reply.send({
    message: "ORDER SERVICE AUTHENTICATED 👌!",
    userId: request.userId,
  });
});

fastify.register(orderRoute);
fastify.register(voucherRoute);

const start = async () => {
  try {
    await Promise.all([
      connectOrderDB(),
      producer.connect(),
      consumer.connect(),
    ]);

    await runKafkaSubscriptions();
    await consumer.run();

    await fastify.listen({
      port: 8001,
      host: "0.0.0.0",
    });

    console.log("Order service is running on port 8001");
  } catch (err) {
    console.log("ERROR: ", err);
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
