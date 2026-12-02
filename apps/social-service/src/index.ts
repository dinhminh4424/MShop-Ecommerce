import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import { connectSocialDB } from "@repo/social-db";
import Fastify from "fastify";
import { mkdir } from "node:fs/promises";
import { dmRoute } from "./routes/dm.route.js";
import { postRoute } from "./routes/post.route.js";
import { profileRoute } from "./routes/profile.route.js";
import { uploadRoute } from "./routes/upload.route.js";
import { initSocketServer } from "./socket.js";
import { ALLOWED_ORIGINS } from "./utils/origins.js";
import { MAX_IMAGE_SIZE, UPLOAD_DIR, UPLOAD_PREFIX } from "./utils/uploads.js";

const fastify = Fastify({
  logger: true,
});

const start = async () => {
  try {
    await connectSocialDB();

    await fastify.register(cors, {
      origin: ALLOWED_ORIGINS,
      credentials: true,
    });

    await mkdir(UPLOAD_DIR, { recursive: true });

    await fastify.register(multipart, {
      limits: { fileSize: MAX_IMAGE_SIZE, files: 1 },
    });

    // Ảnh bài viết được phục vụ công khai qua URL có UUID
    await fastify.register(fastifyStatic, {
      root: UPLOAD_DIR,
      prefix: UPLOAD_PREFIX,
      decorateReply: false,
    });

    await fastify.register(profileRoute);
    await fastify.register(postRoute);
    await fastify.register(dmRoute);
    await fastify.register(uploadRoute);

    initSocketServer(fastify);

    await fastify.listen({
      port: 8005,
      host: "0.0.0.0",
    });

    console.log("Social service is running on port 8005");
  } catch (err) {
    console.log("ERROR: ", err);
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
