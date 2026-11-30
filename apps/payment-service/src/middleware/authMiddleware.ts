import { getBearerToken, verifyAccessToken } from "@repo/auth";
import type { UserRole } from "@repo/types";
import { createMiddleware } from "hono/factory";

export type AppEnv = {
  Variables: {
    userId: string;
    role: UserRole;
  };
};

/** Đọc token nếu có (không chặn), dùng chung cho mọi route payment. */
export const attachAuth = createMiddleware<AppEnv>(async (c, next) => {
  const payload = verifyAccessToken(
    getBearerToken(c.req.header("authorization")),
  );

  if (payload) {
    c.set("userId", payload.sub);
    c.set("role", payload.role);
  }

  await next();
});

export const shouldBeUser = createMiddleware<AppEnv>(async (c, next) => {
  if (!c.get("userId")) {
    return c.json(
      {
        message: "You are not logged in.",
      },
      401,
    );
  }

  await next();
});

export const shouldBeAdmin = createMiddleware<AppEnv>(async (c, next) => {
  if (!c.get("userId")) {
    return c.json(
      {
        message: "You are not logged in.",
      },
      401,
    );
  }

  if (c.get("role") !== "admin") {
    return c.json(
      {
        message: "UNAUTHORIZED!",
      },
      403,
    );
  }

  await next();
});
