import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import {
  attachAuth,
  shouldBeAdmin,
  shouldBeUser,
} from "./middleware/authMiddleware.js";
import categoryRouter from "./routes/category.route";
import productRouter from "./routes/product.route";
import reviewRouter from "./routes/review.route";
import { consumer, producer } from "./utils/kafka.js";
import { runKafkaSubscriptions } from "./utils/subscriptions.js";
import { cachePing, getCacheStats } from "./utils/cache.js";

const app = express();

const ALLOWED_ORIGINS = (
  process.env.ALLOWED_ORIGINS ?? "http://localhost:3002,http://localhost:3003"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(express.json());
app.use(attachAuth);

app.use(
  cors({
    origin: ALLOWED_ORIGINS,
    credentials: true,
  }),
);

app.get("/health", async (req: Request, res: Response) => {
  //  res.json("Product endpoint works!");
  return res.status(200).json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: Date.now(),
    // Redis chết không làm healthcheck fail — API vẫn phục vụ từ Postgres
    cache: await cachePing(),
  });
});

app.get("/test", shouldBeUser, (req, res) => {
  res.json({
    message: "PRODUCT SERVICE AUTHENTICATED 👌!",
    userId: req.userId,
  });
});

// Thống kê cache (hit/miss, TTL, Redis) — chỉ admin xem được
app.get("/cache/stats", shouldBeAdmin, async (req: Request, res: Response) => {
  return res.status(200).json({
    message: "Cache stats",
    ...(await getCacheStats()),
  });
});

app.use("/products", productRouter);
app.use("/categories", categoryRouter);
app.use("/reviews", reviewRouter);

app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.log(err);
  return res
    .status(err.status || 500)
    .json({ message: err.message || "Inter Server Error! 💣" });
});

const start = async () => {
  try {
    // producer: phát product.created/updated/deleted cho payment-service
    // consumer: nhận order.stock để trừ kho khi đơn đã thanh toán
    await Promise.all([producer.connect(), consumer.connect()]);

    await runKafkaSubscriptions();
    await consumer.run();

    app.listen(8000, () => {
      console.log("Product service is running port 8000");
    });
  } catch (error) {
    console.log("ERROR: ", error);
    process.exit(1);
  }
};

start();
