import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import { attachAuth, shouldBeUser } from "./middleware/authMiddleware.js";
import categoryRouter from "./routes/category.route";
import productRouter from "./routes/product.route";
import reviewRouter from "./routes/review.route";
import { producer } from "./utils/kafka.js";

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

app.get("/health", (req: Request, res: Response) => {
  //  res.json("Product endpoint works!");
  return res.status(200).json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: Date.now(),
  });
});

app.get("/test", shouldBeUser, (req, res) => {
  res.json({
    message: "PRODUCT SERVICE AUTHENTICATED 👌!",
    userId: req.userId,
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
    await producer.connect();

    app.listen(8000, () => {
      console.log("Product service is running port 8000");
    });
  } catch (error) {
    console.log("ERROR: ", error);
    process.exit(1);
  }
};

start();
