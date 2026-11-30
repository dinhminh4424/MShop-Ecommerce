import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import { connectChatDB } from "@repo/chat-db";
import Fastify from "fastify";
import { mkdir } from "node:fs/promises";
import { conversationRoute } from "./routes/conversation.route.js";
import { uploadRoute } from "./routes/upload.route.js";
import { initSocketServer } from "./socket.js";
import { ALLOWED_ORIGINS } from "./utils/origins.js";
import { MAX_FILE_SIZE, UPLOAD_DIR, UPLOAD_PREFIX } from "./utils/uploads.js";

const fastify = Fastify({
  logger: true,
});

const start = async () => {
  try {
    await connectChatDB();

    await fastify.register(cors, {
      origin: ALLOWED_ORIGINS,
      credentials: true,
    });

    await mkdir(UPLOAD_DIR, { recursive: true });

    await fastify.register(multipart, {
      limits: { fileSize: MAX_FILE_SIZE, files: 1 },
    });

    // File đính kèm được phục vụ công khai qua URL có UUID
    await fastify.register(fastifyStatic, {
      root: UPLOAD_DIR,
      prefix: UPLOAD_PREFIX,
      decorateReply: false,
    });

    await fastify.register(conversationRoute);
    await fastify.register(uploadRoute);

    initSocketServer(fastify);

    await fastify.listen({
      port: 8004,
      host: "0.0.0.0",
    });

    console.log("Chat service is running on port 8004");
  } catch (err) {
    console.log("ERROR: ", err);
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
