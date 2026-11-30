import { ACCESS_TOKEN_TTL_SECONDS, signAccessToken } from "@repo/auth";
import { db, type User } from "@repo/product-db";
import {
  LoginSchema,
  RefreshTokenSchema,
  RegisterSchema,
  UpdateProfileSchema,
  type AuthSession,
} from "@repo/types";
import { randomUUID } from "node:crypto";
import { Router, type Request } from "express";
import { shouldBeUser } from "../middleware/authMiddleware";
import { hashPassword, verifyPassword } from "../utils/password";
import {
  issueRefreshToken,
  revokeAllRefreshTokens,
  revokeRefreshToken,
  rotateRefreshToken,
  type IssuedRefreshToken,
} from "../utils/refresh-tokens";
import {
  findUserByEmail,
  findUserById,
  findUserByUsername,
  getDisplayName,
  toAuthUser,
} from "../utils/users";

const router: Router = Router();

const getUserAgent = (req: Request): string => req.headers["user-agent"] ?? "";

const buildSession = async (
  user: User,
  req: Request,
  refreshToken?: IssuedRefreshToken,
): Promise<AuthSession> => {
  const authUser = toAuthUser(user);

  const token = signAccessToken({
    userId: authUser.id,
    email: authUser.email,
    username: authUser.username,
    name: getDisplayName(user),
    role: authUser.role,
  });

  const refresh =
    refreshToken ?? (await issueRefreshToken(authUser.id, getUserAgent(req)));

  return {
    token,
    expiresAt: Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000,
    refreshToken: refresh.token,
    refreshExpiresAt: refresh.expiresAt,
    user: authUser,
  };
};

// POST /auth/register — tạo tài khoản khách hàng
router.post("/register", async (req, res, next) => {
  try {
    const parsed = RegisterSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Invalid input!",
      });
    }

    const { email, username, password, firstName, lastName } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim();

    if (await findUserByEmail(normalizedEmail)) {
      return res.status(409).json({ message: "Email is already in use!" });
    }

    if (await findUserByUsername(normalizedUsername)) {
      return res.status(409).json({ message: "Username is already taken!" });
    }

    const user = await db.orm.public.User.create({
      id: randomUUID(),
      email: normalizedEmail,
      username: normalizedUsername,
      passwordHash: await hashPassword(password),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      imageUrl: "",
      role: "user",
      banned: false,
      createdAt: new Date().toISOString(),
    });

    return res.status(201).json(await buildSession(user, req));
  } catch (error) {
    return next(error);
  }
});

// POST /auth/login
router.post("/login", async (req, res, next) => {
  try {
    const parsed = LoginSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Invalid input!",
      });
    }

    const user = await findUserByEmail(parsed.data.email.trim().toLowerCase());

    if (
      !user ||
      !(await verifyPassword(parsed.data.password, user.passwordHash))
    ) {
      return res.status(401).json({ message: "Invalid email or password!" });
    }

    if (user.banned) {
      return res.status(403).json({ message: "This account has been banned!" });
    }

    return res.status(200).json(await buildSession(user, req));
  } catch (error) {
    return next(error);
  }
});

// POST /auth/refresh — đổi refresh token lấy access token mới (rotation)
router.post("/refresh", async (req, res, next) => {
  try {
    const parsed = RefreshTokenSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Invalid input!",
      });
    }

    const rotated = await rotateRefreshToken(
      parsed.data.refreshToken,
      getUserAgent(req),
    );

    if (rotated.status !== "ok") {
      return res.status(401).json({
        message:
          rotated.status === "expired"
            ? "Session expired, please sign in again!"
            : "Invalid refresh token!",
      });
    }

    const user = await findUserById(rotated.userId);

    // User có thể đã bị xoá/ban sau khi refresh token được phát hành
    if (!user) {
      await revokeAllRefreshTokens(rotated.userId);
      return res.status(401).json({ message: "User not found!" });
    }

    if (user.banned) {
      await revokeAllRefreshTokens(rotated.userId);
      return res.status(403).json({ message: "This account has been banned!" });
    }

    return res.status(200).json(await buildSession(user, req, rotated.issued));
  } catch (error) {
    return next(error);
  }
});

// POST /auth/logout — thu hồi refresh token hiện tại
router.post("/logout", async (req, res, next) => {
  try {
    const parsed = RefreshTokenSchema.safeParse(req.body);

    if (parsed.success) {
      await revokeRefreshToken(parsed.data.refreshToken);
    }

    // Luôn trả 204: logout phải idempotent, không lộ token có tồn tại hay không
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

// GET /auth/me — trả user mới nhất từ DB (role có thể đã đổi sau khi token phát hành)
router.get("/me", shouldBeUser, async (req, res, next) => {
  try {
    const user = await findUserById(req.userId as string);

    if (!user) {
      return res.status(404).json({ message: "User not found!" });
    }

    return res.status(200).json({ user: toAuthUser(user) });
  } catch (error) {
    return next(error);
  }
});

// PATCH /auth/me — user tự cập nhật hồ sơ (tên, ảnh); không đổi được role/banned
router.patch("/me", shouldBeUser, async (req, res, next) => {
  try {
    const parsed = UpdateProfileSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Invalid input!",
      });
    }

    const existing = await findUserById(req.userId as string);

    if (!existing) {
      return res.status(404).json({ message: "User not found!" });
    }

    const { firstName, lastName, imageUrl } = parsed.data;

    if (
      firstName === undefined &&
      lastName === undefined &&
      imageUrl === undefined
    ) {
      return res.status(200).json({ user: toAuthUser(existing) });
    }

    const user = await db.orm.public.User.where((item) =>
      item.id.eq(existing.id),
    ).update({
      ...(firstName !== undefined ? { firstName: firstName.trim() } : {}),
      ...(lastName !== undefined ? { lastName: lastName.trim() } : {}),
      ...(imageUrl !== undefined ? { imageUrl } : {}),
    });

    if (!user) {
      return res.status(404).json({ message: "User not found!" });
    }

    return res.status(200).json({ user: toAuthUser(user) });
  } catch (error) {
    return next(error);
  }
});

export default router;
