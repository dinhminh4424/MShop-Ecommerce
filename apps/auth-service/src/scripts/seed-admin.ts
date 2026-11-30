import { db } from "@repo/product-db";
import { randomUUID } from "node:crypto";
import { hashPassword } from "../utils/password.js";
import { findUserByEmail } from "../utils/users.js";

/**
 * Tạo/cập nhật tài khoản admin để đăng nhập dashboard.
 * Chạy: pnpm seed:admin (trong apps/auth-service)
 *
 * Ghi đè bằng biến môi trường ADMIN_EMAIL / ADMIN_PASSWORD nếu cần.
 */
const email = (process.env.ADMIN_EMAIL ?? "admin@ecom.dev")
  .trim()
  .toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? "Admin@12345";
const username = (process.env.ADMIN_USERNAME ?? "admin").trim();
const firstName = process.env.ADMIN_FIRST_NAME ?? "Store";
const lastName = process.env.ADMIN_LAST_NAME ?? "Admin";

const main = async () => {
  const passwordHash = await hashPassword(password);
  const existing = await findUserByEmail(email);

  if (existing) {
    await db.orm.public.User.where((user) => user.id.eq(existing.id)).update({
      passwordHash,
      role: "admin",
      banned: false,
      firstName,
      lastName,
    });

    console.log(
      `♻️  Updated admin account: ${email} (username: ${existing.username})`,
    );

    return;
  }

  const user = await db.orm.public.User.create({
    id: randomUUID(),
    email,
    username,
    passwordHash,
    firstName,
    lastName,
    imageUrl: "",
    role: "admin",
    banned: false,
    createdAt: new Date().toISOString(),
  });

  console.log(
    `✅ Created admin account: ${user.email} (username: ${user.username})`,
  );
};

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Failed to seed admin:", error);
    process.exit(1);
  });
