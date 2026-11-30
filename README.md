# MShop-Ecommerce

Nền tảng thương mại điện tử dạng microservice: một storefront cho khách hàng, một dashboard quản trị,
6 backend service độc lập, giao tiếp qua Kafka và chạy toàn bộ bằng Docker ở máy local.

## Kiến trúc

```
Trình duyệt ──► client  :3002   (storefront, Next.js)
             └► admin  :3003   (dashboard, Next.js)
                     │
      /api/proxy/*, /api/auth/*   ← route handler phía server, gắn token httpOnly
                     │
              network `ecom` (Docker)
   ┌─────────┬───────┴──────┬──────────┬─────────┬────────┐
   ▼         ▼              ▼          ▼         ▼        ▼
 auth    product         order     payment    chat     email
 :8003    :8000          :8001      :8002     :8004   (worker)
   │         │              │          │         │        │
 postgres  postgres       mongo      kafka     mongo    kafka
```

| Thành phần | Cổng (host) | Mô tả                                                              |
| ---------- | ----------- | ------------------------------------------------------------------ |
| `client`   | 3002        | Storefront: sản phẩm, giỏ hàng, thanh toán, chat                   |
| `admin`    | 3003        | Quản trị: sản phẩm, đơn hàng, người dùng, hộp thư                  |
| `product`  | 8000        | Sản phẩm, danh mục, review (PostgreSQL + Prisma)                   |
| `order`    | 8001        | Đơn hàng (MongoDB), nghe sự kiện thanh toán từ Kafka               |
| `payment`  | 8002        | Thanh toán (thẻ / chuyển khoản / COD), webhook Stripe cho kiểm thử |
| `auth`     | 8003        | Đăng ký/đăng nhập, access/refresh token                            |
| `chat`     | 8004        | Hội thoại realtime (socket.io), upload tệp                         |
| `email`    | —           | Gửi mail giao dịch qua Gmail SMTP theo sự kiện Kafka               |

## Tech stack

- **Frontend**: Next.js 15 (App Router, Turbopack), React 19, Tailwind CSS v4, zustand
- **Backend**: Node.js 24, TypeScript, Express 5 / Fastify, socket.io
- **Dữ liệu**: PostgreSQL 17 + Prisma 8, MongoDB 7 + Mongoose
- **Hạ tầng**: Docker Compose, Apache Kafka 3.9 (KRaft), Turborepo, pnpm workspace

## Bắt đầu

Yêu cầu: Docker Desktop (≥ 8GB RAM cho engine), Node.js ≥ 24, pnpm 11.

```bash
cp .env.example .env          # điền JWT_SECRET, Gmail, Cloudinary, ...

docker compose up -d --build  # lần đầu ~10 phút
docker compose ps             # tất cả service phải healthy
```

Mở http://localhost:3002 (storefront) và http://localhost:3003/sign-in (quản trị).
Tài khoản admin mặc định lấy từ `ADMIN_EMAIL` / `ADMIN_PASSWORD` trong `.env`.

Chi tiết từng bước (dữ liệu, seed, xử lý lỗi thường gặp): [docs/huong-dan-chay](./docs/huong-dan-chay/README.md).

### Chạy trên máy không dùng Docker cho frontend

```bash
docker compose up -d postgres mongo kafka auth product order payment chat email
pnpm --filter client dev     # :3002
pnpm --filter admin dev      # :3003
```

## Cấu trúc thư mục

```
apps/
  client/          storefront (Next.js)
  admin/           dashboard quản trị (Next.js)
  auth-service/    product-service/  order-service/
  payment-service/ chat-service/     email-service/
packages/
  auth/            ký & verify JWT
  types/           type dùng chung
  kafka/           producer/consumer wrapper
  product-db/      Prisma schema + migration
  order-db/        Mongoose model đơn hàng
  chat-db/         Mongoose model hội thoại
  eslint-config/   typescript-config/   ui/
docker/            Dockerfile backend & frontend
docs/              runbook vận hành
scripts/           e2e-smoke.mjs
```

## Lệnh thường dùng

| Lệnh                                        | Tác dụng                                        |
| ------------------------------------------- | ----------------------------------------------- |
| `docker compose up -d`                      | Bật toàn bộ stack                               |
| `docker compose logs -f`                    | Theo dõi log                                    |
| `pnpm lint`                                 | Lint toàn monorepo (Turborepo)                  |
| `pnpm check-types`                          | Kiểm tra type toàn monorepo                     |
| `pnpm e2e:smoke`                            | Smoke test E2E: đăng ký → thanh toán → đơn hàng |
| `pnpm --filter @repo/product-db db:migrate` | Áp migration Prisma                             |

## Quy ước Git

Mô hình Git Flow:

```
main      ← chỉ nhận merge từ release/* và hotfix/*, mỗi merge gắn tag vX.Y.Z
develop   ← nhánh tích hợp, nhận merge từ feature/*, chore/*, docs/*
feature/* · chore/* · docs/* · release/* · hotfix/*
```

- Commit theo [Conventional Commits](https://www.conventionalcommits.org/): `feat|fix|chore|docs|refactor|test(scope): mô tả`.
- Merge vào `develop`/`main` bằng `--no-ff` để giữ lịch sử nhánh rõ ràng.
- Không commit `.env` hay bất kỳ secret nào; chỉ commit `.env.example`.

## Bảo mật

- Token lưu trong cookie `httpOnly`; browser không đọc được access token.
- Mọi request có xác thực đi qua route handler `/api/proxy/*` của Next.
- Thanh toán local: form thẻ chỉ gửi **4 số cuối** lên server, số thẻ/CVV không được lưu;
  server tính lại tiền từ `product-service` chứ không tin giá client gửi.
- Webhook Stripe được verify bằng `STRIPE_WEBHOOK_SECRET` trước khi xử lý.
