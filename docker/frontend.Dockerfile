# syntax=docker/dockerfile:1
#
# Ảnh DÙNG CHUNG cho 2 frontend Next.js ở môi trường local dev:
#   docker compose up -d --build
# Mỗi container chọn app bằng `command` (pnpm --filter client|admin dev), nên
# chỉ phải `pnpm install` một lần thay vì 2 lần.
#
# docker-compose.yml bind mount `apps/<app>/src` và `packages/*/src` đè lên
# source trong image để hot reload; node_modules vẫn nằm trong image (mount
# node_modules của macOS vào Linux sẽ hỏng binary native như @next/swc).
# Vì vậy khi thêm/bớt dependency phải build lại: `docker compose build client admin`.

FROM node:24-bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && npm install -g pnpm@11.25.0

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps ./apps
COPY packages ./packages

# next dev + eslint chạy bằng devDependencies → cài trước khi đặt NODE_ENV.
RUN pnpm install --frozen-lockfile --filter client... --filter admin...

ENV NODE_ENV=development

EXPOSE 3002 3003

CMD ["pnpm", "--filter", "client", "dev"]
