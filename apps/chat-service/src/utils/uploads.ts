import { join } from "node:path";
import type { ChatAttachmentType } from "@repo/types";

export const UPLOAD_DIR = join(process.cwd(), "uploads");
export const UPLOAD_PREFIX = "/uploads/";
export const MAX_FILE_SIZE = 50 * 1024 * 1024;
export const MAX_ATTACHMENTS_PER_MESSAGE = 3;

// Ảnh/video được phép theo prefix mime, tài liệu văn phòng phải nằm trong danh sách
const DOCUMENT_MIME_TYPES = new Set([
  "application/pdf",
  "application/zip",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
]);

export const isAllowedMimeType = (mimeType: string) => {
  // SVG có thể chứa script khi mở trực tiếp nên không cho phép
  if (mimeType === "image/svg+xml") return false;

  if (mimeType.startsWith("image/") || mimeType.startsWith("video/")) {
    return true;
  }

  return DOCUMENT_MIME_TYPES.has(mimeType);
};

export const detectAttachmentType = (
  mimeType: string,
): ChatAttachmentType["type"] => {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/")) return "video";

  return "file";
};
