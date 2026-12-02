import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, stat, unlink } from "node:fs/promises";
import { extname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import type { SocialUploadType } from "@repo/types";
import type { FastifyInstance } from "fastify";
import { requireUser } from "../utils/auth.js";
import {
  isAllowedImageType,
  UPLOAD_DIR,
  UPLOAD_PREFIX,
} from "../utils/uploads.js";

export const uploadRoute = async (fastify: FastifyInstance) => {
  fastify.post(
    "/uploads",
    { preHandler: requireUser },
    async (request, reply) => {
      const file = await request.file();

      if (!file) {
        return reply.status(400).send({ message: "Vui lòng chọn ảnh!" });
      }

      if (!isAllowedImageType(file.mimetype)) {
        // Phải đọc hết stream, nếu không kết nối sẽ bị treo
        await file.file.resume();
        return reply
          .status(415)
          .send({ message: "Chỉ hỗ trợ ảnh JPG, PNG, WEBP hoặc GIF!" });
      }

      await mkdir(UPLOAD_DIR, { recursive: true });

      const extension = extname(file.filename).toLowerCase().slice(0, 12);
      const filename = `${randomUUID()}${extension}`;
      const filePath = join(UPLOAD_DIR, filename);

      await pipeline(file.file, createWriteStream(filePath));

      if (file.file.truncated) {
        await unlink(filePath).catch(() => {});
        return reply.status(413).send({ message: "Ảnh vượt quá 5MB!" });
      }

      const { size } = await stat(filePath);

      const upload: SocialUploadType = {
        url: `${UPLOAD_PREFIX}${filename}`,
        name: file.filename,
        size,
        mimeType: file.mimetype,
      };

      return reply.status(201).send(upload);
    },
  );
};
