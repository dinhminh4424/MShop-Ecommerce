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
   ┌─────────┬───────┴──────┬──────────┬─────────┬────────┬────────┐
   ▼         ▼              ▼          ▼         ▼        ▼        ▼
 auth    product         order     payment    chat     social   email
 :8003    :8000          :8001      :8002     :8004    :8005    (worker)
   │         │              │          │         │        │        │
 postgres  postgres+redis mongo      kafka     mongo    mongo    kafka
```

| Thành phần | Cổng (host) | Mô tả                                                       |
| ---------- | ----------- | ----------------------------------------------------------- |
| `client`   | 3002        | Storefront: sản phẩm, giỏ hàng, thanh toán, chat, cộng đồng |
| `admin`    | 3003        | Quản trị: sản phẩm, đơn hàng, người dùng, hộp thư           |
| `product`  | 8000        | Sản phẩm, danh mục, review (PostgreSQL + Prisma)            |
| `order`    | 8001        | Đơn hàng (MongoDB), nghe sự kiện thanh toán từ Kafka        |
| `payment`  | 8002        | Stripe checkout session + webhook xác thực chữ ký           |
| `auth`     | 8003        | Đăng ký/đăng nhập, access/refresh token                     |
| `chat`     | 8004        | Hội thoại realtime (socket.io), upload tệp                  |
| `social`   | 8005        | Cộng đồng: bài viết, theo dõi, bình luận, tin nhắn riêng    |
| `redis`    | 6380        | Cache đọc cho `product-service` (TTL + invalidate khi ghi)  |
| `email`    | —           | Gửi mail giao dịch qua Gmail SMTP theo sự kiện Kafka        |

## Tech stack

- **Frontend**: Next.js 15 (App Router, Turbopack), React 19, Tailwind CSS v4, zustand
- **Backend**: Node.js 24, TypeScript, Express 5 / Fastify, socket.io
- **Dữ liệu**: PostgreSQL 17 + Prisma 8, MongoDB 7 + Mongoose
- **Hạ tầng**: Docker Compose, Apache Kafka 3.9 (KRaft), Redis 7, Turborepo, pnpm workspace

## Bắt đầu

Yêu cầu: Docker Desktop (≥ 8GB RAM cho engine), Node.js ≥ 24, pnpm 11.

```bash
cp .env.example .env          # điền JWT_SECRET, Stripe key, ...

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
  payment-service/ chat-service/     social-service/  email-service/
packages/
  auth/            ký & verify JWT
  types/           type dùng chung
  kafka/           producer/consumer wrapper
  product-db/      Prisma schema + migration
  order-db/        Mongoose model đơn hàng
  chat-db/         Mongoose model hội thoại
  social-db/       Mongoose model bài viết / theo dõi / tin nhắn riêng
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

## Cộng đồng (social-service)

Mở http://localhost:3002/social để dùng mạng xã hội của storefront:

- **Bảng tin** (`/social`): đăng bài kèm ảnh, chia sẻ sản phẩm, like và bình luận; tab _Đang theo dõi_ chỉ hiện bài của người mình follow.
- **Hồ sơ** (`/social/u/<userId>`): xem bài viết, theo dõi/bỏ theo dõi, sửa giới thiệu, mở hội thoại.
- **Tin nhắn** (`/social/messages`): nhắn tin riêng 1-1, cập nhật realtime qua socket.io.
- Nút **Chia sẻ lên cộng đồng** trên trang chi tiết sản phẩm mở composer với sản phẩm đính kèm sẵn.

Ảnh bài viết lưu ở volume `social_uploads` (`apps/social-service/uploads`), dữ liệu ở database `social` trên container Mongo. Không cần migrate: collection được tạo tự động ở lần ghi đầu tiên.

Khi chạy frontend trên HOST (`pnpm --filter client dev`), thêm vào `apps/client/.env`:

```bash
NEXT_PUBLIC_SOCIAL_SERVICE_URL=http://localhost:8005
SOCIAL_SERVICE_URL=http://localhost:8005
```

và chạy social-service bằng `pnpm --filter social-service dev` (đã có `apps/social-service/.env` trỏ về Mongo `localhost:27018`).

Cache của product-service khi chạy trên HOST dùng Redis đã publish:

```bash
REDIS_URL=redis://localhost:6380   # apps/product-service/.env
```

## Cache sản phẩm (Redis)

`product-service` cache read-through cho các API đọc nhiều, dùng container `redis`
(`redis://redis:6379` trong network `ecom`, publish `localhost:6380` cho HOST):

| Endpoint            | Key                                 | TTL mặc định |
| ------------------- | ----------------------------------- | ------------ |
| `GET /products`     | `cache:products:v<ver>:list:<hash>` | 60s          |
| `GET /products/:id` | `cache:products:v<ver>:item:<id>`   | 120s         |
| `GET /categories`   | `cache:categories:v<ver>:list`      | 300s         |

- Response có header `X-Cache: HIT | MISS` để kiểm tra nhanh.
- Mọi thao tác ghi (tạo/sửa/xoá sản phẩm, đổi trạng thái review, thêm/sửa/xoá danh mục)
  tăng `cache:version:<scope>`; key cũ thành mồ côi và tự hết hạn theo TTL — không cần
  `SCAN`/`KEYS` trên Redis.
- Redis chết thì API vẫn trả `200` từ Postgres (`X-Cache: MISS`), `/health` báo
  `cache: "down"` và tự nối lại khi Redis lên.
- `GET /cache/stats` (chỉ admin) trả hit/miss, hit rate, lỗi, TTL và bộ nhớ Redis.
- TTL đổi bằng `CACHE_TTL_PRODUCTS` / `CACHE_TTL_PRODUCT` / `CACHE_TTL_CATEGORIES` (giây).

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
- Webhook Stripe được verify bằng `STRIPE_WEBHOOK_SECRET` trước khi xử lý.
