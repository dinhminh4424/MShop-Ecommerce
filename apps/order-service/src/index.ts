import Fastify from "fastify";
import rateLimit from "@fastify/rate-limit";
import { shouldBeUser } from "./middleware/authMiddleware.js";
import { connectOrderDB } from "@repo/order-db";
import { orderRoute } from "./routers/order.js";
import { voucherRoute } from "./routers/voucher.js";
import { consumer, producer } from "./utils/kafka.js";
import { runKafkaSubscriptions } from "./utils/subscriptions.js";
import {
  releaseExpiredReservations,
  syncVoucherCounters,
} from "./utils/voucher.js";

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

// Route thương mại cần giới hạn tần suất (chống dò mã voucher). Các route
// không khai báo config.rateLimit không bị giới hạn vì plugin bật global:false.
fastify.register(async (scoped) => {
  await scoped.register(rateLimit, {
    global: false,
    errorResponseBuilder: (_request, context) => ({
      statusCode: 429,
      error: "Too Many Requests",
      message: `Bạn thao tác quá nhanh, vui lòng thử lại sau ${Math.ceil(
        context.ttl / 1000,
      )} giây!`,
    }),
  });

  await scoped.register(orderRoute);
  await scoped.register(voucherRoute);
});

const start = async () => {
  try {
    await Promise.all([
      connectOrderDB(),
      producer.connect(),
      consumer.connect(),
    ]);

    // Đồng bộ bộ đếm lượt dùng voucher và dọn lượt giữ quá hạn (không chặn
    // khởi động nếu dữ liệu cũ có vấn đề).
    try {
      const [, syncedVouchers] = await Promise.all([
        releaseExpiredReservations(),
        syncVoucherCounters(),
      ]);

      console.log(`Voucher counters synced: ${syncedVouchers}`);
    } catch (error) {
      fastify.log.error({ error }, "Failed to sync voucher counters");
    }

    // Dọn lượt giữ hết hạn định kỳ (khách bỏ ngang thanh toán)
    setInterval(
      () => {
        releaseExpiredReservations().catch((error) =>
          fastify.log.error({ error }, "Failed to release voucher holds"),
        );
      },
      5 * 60 * 1000,
    ).unref();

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
