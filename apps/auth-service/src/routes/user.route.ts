import { db } from "@repo/product-db";
import { UpdateUserSchema, UserFormSchema } from "@repo/types";
import { randomUUID } from "node:crypto";
import { Router } from "express";
import { producer } from "../middleware/kafka";
import { hashPassword } from "../utils/password";
import { revokeAllRefreshTokens } from "../utils/refresh-tokens";
import {
  findUserByEmail,
  findUserById,
  findUserByUsername,
  toAuthUser,
} from "../utils/users";

const router: Router = Router();

// GET /users — admin: danh sách user (giữ shape { data, totalCount })
router.get("/", async (_req, res, next) => {
  try {
    const users = await db.orm.public.User.orderBy((user) =>
      user.createdAt.desc(),
    ).all();

    return res.status(200).json({
      data: users.map(toAuthUser),
      totalCount: users.length,
    });
  } catch (error) {
    return next(error);
  }
});

// GET /users/:id — admin
router.get("/:id", async (req, res, next) => {
  try {
    const user = await findUserById(req.params.id as string);

    if (!user) {
      return res.status(404).json({ message: "User not found!" });
    }

    return res.status(200).json(toAuthUser(user));
  } catch (error) {
    return next(error);
  }
});

// POST /users — admin tạo user (mật khẩu do admin đặt)
router.post("/", async (req, res, next) => {
  try {
    const parsed = UserFormSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Invalid input!",
      });
    }

    const { email, username, password, firstName, lastName, role } =
      parsed.data;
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
      role,
      banned: false,
      createdAt: new Date().toISOString(),
    });

    await producer.send("user.created", {
      value: {
        username: user.username,
        email: user.email,
      },
    });

    return res.status(201).json(toAuthUser(user));
  } catch (error) {
    return next(error);
  }
});

// PATCH /users/:id — admin cập nhật thông tin / role / trạng thái
router.patch("/:id", async (req, res, next) => {
  try {
    const id = req.params.id as string;
    const parsed = UpdateUserSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Invalid input!",
      });
    }

    // Admin không thể tự ban chính mình — tránh tự khoá tài khoản đang dùng
    if (parsed.data.banned === true && id === req.userId) {
      return res.status(400).json({ message: "You cannot ban yourself!" });
    }

    const existing = await findUserById(id);

    if (!existing) {
      return res.status(404).json({ message: "User not found!" });
    }

    const { password, email, username, ...rest } = parsed.data;

    if (email && email.trim().toLowerCase() !== existing.email) {
      const duplicated = await findUserByEmail(email.trim().toLowerCase());

      if (duplicated) {
        return res.status(409).json({ message: "Email is already in use!" });
      }
    }

    if (username && username.trim() !== existing.username) {
      const duplicated = await findUserByUsername(username.trim());

      if (duplicated) {
        return res.status(409).json({ message: "Username is already taken!" });
      }
    }

    const user = await db.orm.public.User.where((item) =>
      item.id.eq(id),
    ).update({
      ...rest,
      ...(email ? { email: email.trim().toLowerCase() } : {}),
      ...(username ? { username: username.trim() } : {}),
      ...(password ? { passwordHash: await hashPassword(password) } : {}),
    });

    if (!user) {
      return res.status(404).json({ message: "User not found!" });
    }

    // Đổi mật khẩu / role / trạng thái ban → thu hồi refresh token, buộc đăng nhập lại
    if (password || parsed.data.role || parsed.data.banned !== undefined) {
      await revokeAllRefreshTokens(id);
    }

    return res.status(200).json(toAuthUser(user));
  } catch (error) {
    return next(error);
  }
});

// DELETE /users/:id — admin
router.delete("/:id", async (req, res, next) => {
  try {
    const id = req.params.id as string;

    if (id === req.userId) {
      return res.status(400).json({ message: "You cannot delete yourself!" });
    }

    const existing = await findUserById(id);

    if (!existing) {
      return res.status(404).json({ message: "User not found!" });
    }

    const user = await db.orm.public.User.where((item) =>
      item.id.eq(id),
    ).delete();

    if (!user) {
      return res.status(404).json({ message: "User not found!" });
    }

    // Dọn refresh token của user đã bị xoá
    await revokeAllRefreshTokens(id);

    return res.status(200).json(toAuthUser(user));
  } catch (error) {
    return next(error);
  }
});

export default router;
