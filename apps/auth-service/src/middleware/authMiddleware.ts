import { getBearerToken, verifyAccessToken } from "@repo/auth";
import type { UserRole } from "@repo/types";
import { NextFunction, Request, Response } from "express";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      role?: UserRole;
    }
  }
}

/**
 * Đọc access token nếu có nhưng không chặn request.
 * Dùng cho route public nhưng vẫn cần biết người xem (ví dụ review bị ẩn).
 */
export const attachAuth = (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  const payload = verifyAccessToken(getBearerToken(req.headers.authorization));

  if (payload) {
    req.userId = payload.sub;
    req.role = payload.role;
  }

  return next();
};

export const shouldBeUser = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (!req.userId) {
    return res.status(401).json({
      message: "YOU ARE NOT LOGGED IN!",
    });
  }

  return next();
};

export const shouldBeAdmin = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (!req.userId) {
    return res.status(401).json({
      message: "YOU ARE NOT LOGGED IN!",
    });
  }

  if (req.role !== "admin") {
    return res.status(403).send({
      message: "UNAUTHORIZED!",
    });
  }

  return next();
};
