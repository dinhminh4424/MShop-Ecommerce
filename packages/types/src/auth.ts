import z from "zod";

export const userRoles = ["user", "admin"] as const;

export type UserRole = (typeof userRoles)[number];

/** User trả về từ auth-service (không bao giờ chứa passwordHash). */
export interface AuthUser {
  id: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  imageUrl: string;
  role: UserRole;
  banned: boolean;
  createdAt: string;
}

/** Response của /auth/login, /auth/register và /auth/refresh. */
export interface AuthSession {
  token: string;
  /** Unix timestamp (ms) — client dùng để tự xoá token hết hạn. */
  expiresAt: number;
  /** Chuỗi opaque dùng để lấy access token mới; mỗi lần refresh sẽ bị thay thế. */
  refreshToken: string;
  /** Unix timestamp (ms) của refresh token. */
  refreshExpiresAt: number;
  user: AuthUser;
}

/** Body của POST /auth/refresh và POST /auth/logout. */
export const RefreshTokenSchema = z.object({
  refreshToken: z.string({ message: "Refresh token is required!" }).min(1),
});

export type RefreshTokenInput = z.infer<typeof RefreshTokenSchema>;

/**
 * Session mà Next server trả cho browser (`/api/auth/*`).
 * Không chứa token: access token + refresh token nằm trong cookie httpOnly,
 * browser chỉ nhận thông tin user và hạn của access token.
 */
export interface AuthClientSession {
  user: AuthUser;
  /** Unix timestamp (ms) của access token — dùng để gia hạn trước khi hết hạn. */
  expiresAt: number;
}

export const RegisterSchema = z.object({
  firstName: z
    .string({ message: "First name is required!" })
    .min(1, { message: "First name is required!" })
    .max(50),
  lastName: z
    .string({ message: "Last name is required!" })
    .min(1, { message: "Last name is required!" })
    .max(50),
  username: z
    .string({ message: "Username is required!" })
    .min(2, { message: "Username must be at least 2 characters!" })
    .max(50),
  email: z.string({ message: "Email is required!" }).email({
    message: "Invalid email address!",
  }),
  password: z
    .string({ message: "Password is required!" })
    .min(8, { message: "Password must be at least 8 characters!" })
    .max(72),
});

export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.string({ message: "Email is required!" }).email({
    message: "Invalid email address!",
  }),
  password: z.string({ message: "Password is required!" }).min(1, {
    message: "Password is required!",
  }),
});

export type LoginInput = z.infer<typeof LoginSchema>;

/** Form admin dùng để tạo user mới. */
export const UserFormSchema = RegisterSchema.extend({
  role: z.enum(userRoles).default("user"),
});

export type UserFormInput = z.infer<typeof UserFormSchema>;

/** Form admin dùng để sửa user. */
export const UpdateUserSchema = z.object({
  firstName: z.string().min(1).max(50).optional(),
  lastName: z.string().min(1).max(50).optional(),
  username: z.string().min(2).max(50).optional(),
  email: z.string().email().optional(),
  password: z.string().min(8).max(72).optional(),
  /** Chuỗi rỗng = xoá ảnh. */
  imageUrl: z.string().max(2048).optional(),
  role: z.enum(userRoles).optional(),
  banned: z.boolean().optional(),
});

export type UpdateUserInput = z.infer<typeof UpdateUserSchema>;

/** Form admin dùng trong giao diện sửa user (các trường bắt buộc + mật khẩu để trống nếu không đổi). */
export const EditUserFormSchema = UpdateUserSchema.extend({
  firstName: z.string({ message: "First name is required!" }).min(1).max(50),
  lastName: z.string({ message: "Last name is required!" }).min(1).max(50),
  username: z.string().min(2).max(50),
  email: z.string().email(),
  password: z.string().min(8).max(72).or(z.literal("")),
  imageUrl: z.string().max(2048),
});

export type EditUserFormInput = z.infer<typeof EditUserFormSchema>;

/** User tự cập nhật hồ sơ của mình — không đổi được role / trạng thái. */
export const UpdateProfileSchema = UpdateUserSchema.pick({
  firstName: true,
  lastName: true,
  imageUrl: true,
});

export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;
