# syntax=docker/dockerfile:1
#
# Một Dockerfile dùng chung cho 6 service Node của monorepo.
#   docker build -f docker/service.Dockerfile --build-arg SERVICE=auth-service -t ecom/auth-service .
#
# Build context phải là repo root (vì dùng @repo/* workspace).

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

# Cài devDependencies vì tsx nằm trong devDependencies — KHÔNG đặt
# NODE_ENV=production trước bước này, nếu không pnpm sẽ bỏ qua tsx.
ARG SERVICE
ENV SERVICE=${SERVICE}
RUN pnpm install --frozen-lockfile --filter "${SERVICE}..."

ENV NODE_ENV=production

EXPOSE 8000

CMD ["sh", "-lc", "pnpm --filter \"$SERVICE\" exec tsx src/index.ts"]
