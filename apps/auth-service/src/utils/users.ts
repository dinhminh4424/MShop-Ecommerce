import { db, type User } from "@repo/product-db";
import type { AuthUser } from "@repo/types";

/** Map row DB sang shape công khai (không lộ passwordHash). */
export const toAuthUser = (user: User): AuthUser => ({
  id: user.id,
  email: user.email,
  username: user.username,
  firstName: user.firstName,
  lastName: user.lastName,
  imageUrl: user.imageUrl,
  role: user.role === "admin" ? "admin" : "user",
  banned: user.banned,
  createdAt: new Date(user.createdAt).toISOString(),
});

export const getDisplayName = (user: User): string => {
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");

  return fullName.trim() || user.username || user.email;
};

export const findUserById = (id: string): Promise<User | null> =>
  db.orm.public.User.where((user) => user.id.eq(id)).first();

export const findUserByEmail = (email: string): Promise<User | null> =>
  db.orm.public.User.where((user) => user.email.eq(email)).first();

export const findUserByUsername = (username: string): Promise<User | null> =>
  db.orm.public.User.where((user) => user.username.eq(username)).first();
