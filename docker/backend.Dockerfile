# syntax=docker/dockerfile:1
#
# Ảnh DÙNG CHUNG cho 7 backend ở môi trường local dev:
#   docker compose up -d --build
# Mỗi container chọn service bằng `command` (pnpm --filter <service> exec tsx ...)
# nhờ vậy chỉ phải `pnpm install` một lần thay vì 7 lần.
#
# Toàn bộ hệ thống chạy local bằng docker compose (docker-compose.yml).
# docker/service.Dockerfile là biến thể build riêng từng service nếu cần
# image gọn hơn (chỉ chứa 1 service thay vì cả 6).

FROM node:24-bookworm-slim

# Prisma engine cần openssl trên bản slim; tsx chạy TypeScript trực tiếp nên
# chưa cần bước biên dịch ở giai đoạn này.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && npm install -g pnpm@11.25.0

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps ./apps
COPY packages ./packages

# tsx nằm trong devDependencies → phải cài trước khi đặt NODE_ENV=production.
RUN pnpm install --frozen-lockfile \
      --filter auth-service... \
      --filter product-service... \
      --filter order-service... \
      --filter payment-service... \
      --filter chat-service... \
      --filter social-service... \
      --filter email-service...

ENV NODE_ENV=production

EXPOSE 8000

CMD ["pnpm", "--filter", "auth-service", "exec", "tsx", "src/index.ts"]
