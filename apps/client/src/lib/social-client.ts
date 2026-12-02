import type { SocialUploadType } from "@repo/types";

import { socialApi } from "./api";

/**
 * Origin thật của social-service để render ảnh bài viết/tin nhắn.
 * Ảnh upload trả về đường dẫn tương đối (`/uploads/...`).
 */
export const SOCIAL_SERVICE_URL =
  process.env.NEXT_PUBLIC_SOCIAL_SERVICE_URL ?? "http://localhost:8005";

export const resolveSocialMedia = (url: string) =>
  url.startsWith("http") ? url : `${SOCIAL_SERVICE_URL}${url}`;

/**
 * Gọi API mạng xã hội qua proxy cùng site: Next tự gắn access token từ
 * cookie httpOnly nên không cần truyền Authorization ở browser.
 */
export const socialFetch = async (
  path: string,
  init?: RequestInit,
): Promise<Response> => {
  const isFormData = init?.body instanceof FormData;

  const res = await fetch(`${socialApi}${path}`, {
    ...init,
    headers: {
      // FormData phải để browser tự set boundary
      ...(init?.body && !isFormData
        ? { "Content-Type": "application/json" }
        : {}),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);

    throw new Error(
      (data as { message?: string } | null)?.message ??
        `REQUEST_FAILED_${res.status}`,
    );
  }

  return res;
};

export const uploadSocialImage = async (
  file: File,
): Promise<SocialUploadType> => {
  const form = new FormData();
  form.append("file", file);

  const res = await socialFetch("/uploads", { method: "POST", body: form });

  return (await res.json()) as SocialUploadType;
};

/** Thời gian tương đối kiểu mạng xã hội. */
export const formatSocialTime = (value: string) => {
  const diff = Date.now() - new Date(value).getTime();

  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < minute) return "vừa xong";
  if (diff < hour) return `${Math.floor(diff / minute)} phút trước`;
  if (diff < day) return `${Math.floor(diff / hour)} giờ trước`;
  if (diff < 7 * day) return `${Math.floor(diff / day)} ngày trước`;

  return new Date(value).toLocaleDateString("vi-VN");
};

/** Tên hiển thị fallback khi user chưa đặt họ tên. */
export const displayNameOf = (user: {
  firstName?: string;
  lastName?: string;
  username?: string;
  email?: string;
}) =>
  [user.firstName, user.lastName].filter(Boolean).join(" ") ||
  user.username ||
  user.email?.split("@")[0] ||
  "Thành viên";
