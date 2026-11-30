import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import { startRefreshTokenCleanupJob } from "./jobs/refresh-token-cleanup.js";
import { attachAuth, shouldBeAdmin } from "./middleware/authMiddleware.js";
import { producer } from "./middleware/kafka.js";
import authRoute from "./routes/auth.route.js";
import userRoute from "./routes/user.route.js";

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

app.use("/auth", authRoute);
app.use("/users", shouldBeAdmin, userRoute);

app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.log(err);
  return res
    .status(err.status || 500)
    .json({ message: err.message || "Inter Server Error! 💣" });
});

const start = async () => {
  try {
    await producer.connect();

    app.listen(8003, () => {
      console.log("User service is running port 8003");
    });

    startRefreshTokenCleanupJob();
  } catch (error) {
    console.log("ERROR: ", error);
    process.exit(1);
  }
};

start();
