import type { AuthUser } from "@repo/types";

/** Tên hiển thị của tài khoản đang đăng nhập, fallback lần lượt về username rồi email. */
export const getDisplayName = (user: AuthUser): string =>
  [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
  user.username ||
  user.email;

/** Chữ cái đầu của tên, dùng khi user chưa có ảnh đại diện. */
export const getUserInitials = (user: AuthUser): string => {
  const source = getDisplayName(user);
  const initials = source
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");

  return initials.toUpperCase() || "AD";
};
