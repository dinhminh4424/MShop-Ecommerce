import { join } from "node:path";

export const UPLOAD_DIR = join(process.cwd(), "uploads");
export const UPLOAD_PREFIX = "/uploads/";
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

/**
 * Mạng xã hội chỉ nhận ảnh. SVG bị loại vì có thể chứa script khi mở trực tiếp.
 */
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export const isAllowedImageType = (mimeType: string) =>
  ALLOWED_IMAGE_MIME_TYPES.has(mimeType);
