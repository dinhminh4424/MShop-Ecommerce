# 01 — Chạy toàn bộ hệ thống ở máy local bằng Docker

> **Chế độ duy nhất**: tất cả thành phần (frontend + backend + database + Kafka) chạy trong
> Docker ở máy local. Không dùng AWS, không dùng MongoDB Atlas, không cần Internet (trừ
> Stripe/Cloudinary/Gmail nếu bạn dùng các tính năng tương ứng).

Thời gian lần đầu: ~10 phút (chủ yếu là build image).

---

## 0. Thành phần và cổng

| Container  | Vai trò                    | Truy cập từ máy (host)        |
| ---------- | -------------------------- | ----------------------------- |
| `client`   | Storefront Next.js         | http://localhost:3002         |
| `admin`    | Trang quản trị Next.js     | http://localhost:3003/sign-in |
| `auth`     | Đăng nhập / JWT            | http://localhost:8003         |
| `product`  | Sản phẩm, danh mục, review | http://localhost:8000         |
| `order`    | Đơn hàng                   | http://localhost:8001         |
| `payment`  | Stripe checkout            | http://localhost:8002         |
| `chat`     | Chat realtime (socket.io)  | http://localhost:8004         |
| `social`   | Cộng đồng: bài viết, DM    | http://localhost:8005         |
| `email`    | Gửi mail qua Kafka         | — (không mở cổng)             |
| `postgres` | PostgreSQL 17              | `localhost:5423`              |
| `mongo`    | MongoDB 7                  | `localhost:27018`             |
| `redis`    | Cache đọc product-service  | `localhost:6380`              |
| `kafka`    | Kafka (KRaft)              | `localhost:9094`              |

Bên trong network `ecom`, các container gọi nhau bằng **tên service**:
`http://product:8000`, `mongodb://admin:123456@mongo:27017/...`.

---

## Bước 1 — Tạo file `.env`

```bash
cd /Users/minhdinh/Documents/MinhDinh/MtikCode/E-Commerce-no1
cp .env.example .env
```

Giá trị bắt buộc phải điền/sửa:

| Biến                                         | Ghi chú                                                                     |
| -------------------------------------------- | --------------------------------------------------------------------------- |
| `JWT_SECRET`                                 | Phải **trùng** với `JWT_SECRET` trong `apps/client/.env`, `apps/admin/.env` |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Key test của Stripe (chỉ cần khi thử thanh toán)                            |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD`           | Chỉ cần khi thử gửi mail                                                    |
| `MONGO_URL_ORDER`, `MONGO_URL_CHAT`          | Đã trỏ sẵn vào container `mongo`, giữ nguyên                                |

`apps/client/.env` và `apps/admin/.env` đã trỏ về `http://localhost:8000-8004`.
Khi chạy trong Docker, `docker-compose.yml` tự ghi đè các biến server-side
(`AUTH_SERVICE_URL=http://auth:8003`, `PRODUCT_SERVICE_URL=http://product:8000`…) —
bạn không phải sửa gì thêm.

---

## Bước 2 — Build và khởi động

```bash
docker compose up -d --build
```

Lần đầu sẽ build 2 image dùng chung: `ecom-backend:local` (7 backend) và
`ecom-frontend:local` (2 frontend). Các lần sau chỉ cần:

```bash
docker compose up -d
```

Kiểm tra trạng thái (đợi đến khi tất cả là `healthy`):

```bash
docker compose ps
```

Thứ tự khởi động có phụ thuộc: `postgres`/`mongo`/`kafka` healthy → backend → frontend.
Frontend cần ~20-40 giây để Next.js dev biên dịch trang đầu tiên.

---

## Bước 3 — Dữ liệu

### Trường hợp volume `pgdata` cũ còn dữ liệu (mặc định trên máy này)

Không làm gì thêm — dữ liệu sản phẩm/đơn hàng cũ vẫn còn nguyên trong volume.

> Tồn kho: migration `add_product_stock` thêm `stock`/`sold` vào `Product` và bảng
> `StockMovement`. Sản phẩm cũ mặc định **100** để không bị chặn bán; admin sửa
> tồn kho trong form sản phẩm. Khi đơn thanh toán xong, product-service nghe
> Kafka `order.stock` và tự trừ kho (idempotent theo `orderId + productId`).

### Trường hợp database trống (máy mới, hoặc sau `docker compose down -v`)

Chạy migration của Prisma rồi tạo tài khoản admin:

```bash
# 1) Tạo schema (chạy trên HOST, trỏ vào port 5423 đã publish)
pnpm --filter @repo/product-db db:migrate

# 2) Tạo/cập nhật admin trong container auth (đọc ADMIN_EMAIL/ADMIN_PASSWORD từ .env)
docker compose exec auth pnpm --filter auth-service exec tsx src/scripts/seed-admin.ts
```

Hoặc phục hồi từ bản dump có sẵn:

```bash
docker compose exec -T postgres psql -U admin -d products < backups/products-local-2026-11-28-1418.sql
```

MongoDB không cần seed: `order`, `chat` và `social` tự tạo collection khi có dữ liệu đầu tiên.
Dữ liệu Mongo cũ nằm trên Atlas **không** tự chuyển sang — nếu cần, export/import thủ công.

---

## Bước 4 — Kiểm tra

```bash
curl -s -o /dev/null -w "product   %{http_code}\n" http://localhost:8000/health
curl -s -o /dev/null -w "order     %{http_code}\n" http://localhost:8001/health
curl -s -o /dev/null -w "payment   %{http_code}\n" http://localhost:8002/health
curl -s -o /dev/null -w "auth      %{http_code}\n" http://localhost:8003/health
curl -s -o /dev/null -w "chat      %{http_code}\n" http://localhost:8004/health
curl -s -o /dev/null -w "social    %{http_code}\n" http://localhost:8005/health
curl -s -o /dev/null -w "client    %{http_code}\n" http://localhost:3002/
curl -s -o /dev/null -w "admin     %{http_code}\n" http://localhost:3003/sign-in
docker compose exec -T redis redis-cli ping   # PONG
```

Tất cả phải trả `200`. Dữ liệu đi qua proxy của Next (đúng thiết kế):

```bash
curl -s "http://localhost:3002/api/proxy/product/products" | head -c 200; echo
```

Đăng nhập: mở http://localhost:3002 → **Sign in** với `ADMIN_EMAIL` / `ADMIN_PASSWORD`
trong `.env` (mặc định `admin@ecom.dev` / `Admin@12345`), sau đó mở http://localhost:3003.

Chạy smoke test E2E toàn luồng (đăng ký → tạo sản phẩm → webhook Stripe → order →
giao hàng → chat):

```bash
pnpm e2e:smoke
```

Chạy unit test của state machine trạng thái đơn, trạng thái giao hàng và điều
kiện hoàn tiền (không cần hạ tầng):

```bash
pnpm --filter order-service test
```

---

## Trạng thái đơn hàng (thanh toán)

Bốn trạng thái **thanh toán** và luật chuyển nằm ở
`packages/order-db/src/order-status.ts`. Trạng thái giao hàng là trục riêng, xem
mục tiếp theo.

| Từ        | Sang        | Khi nào                                    |
| --------- | ----------- | ------------------------------------------ |
| `success` | `refunded`  | Admin hoàn tiền đơn đã thanh toán          |
| `failed`  | `cancelled` | Khách/admin huỷ đơn chưa thanh toán        |
| —         | —           | `cancelled`, `refunded` là trạng thái cuối |

- Gửi lặp cùng một chuyển trạng thái (bấm 2 lần, event giao lại) là no-op.
- Admin đổi trạng thái ở trang **Orders** → menu hành động, gọi
  `PATCH /orders/:id/status` (cần quyền admin). Khách tự huỷ đơn thất bại của
  mình qua `POST /orders/:id/cancel`.
- Hoàn tiền thật trên Stripe: admin chọn **Mark as refunded** → order-service gọi
  `POST /refunds` (admin-only) của payment-service; endpoint này hoàn toàn bộ
  `amount_total` của Checkout Session với `idempotencyKey` theo orderId, rồi mới
  ghi `refunded` + `refundId`/`refundedAt`. Stripe từ chối thì đơn giữ nguyên
  `success` và admin thấy lỗi trên UI.
- Hoàn tiền cộng lại kho qua Kafka `order.stock.restore` (chống cộng trùng theo
  `StockMovement`).
- Mỗi lần đổi trạng thái được lưu vào `statusHistory` (ai đổi, lúc nào, lý do).

---

## Giao hàng (fulfillment)

Trạng thái giao nằm ở trục riêng với thanh toán
(`packages/order-db/src/order-fulfillment-status.ts`), nhờ vậy đơn có thể giao
xong rồi mới hoàn tiền:

| Từ           | Sang                      | Khi nào                                        |
| ------------ | ------------------------- | ---------------------------------------------- |
| `pending`    | `processing`, `cancelled` | Bắt đầu chuẩn bị hàng / huỷ trước khi gửi      |
| `processing` | `shipped`, `cancelled`    | Giao cho đơn vị vận chuyển / huỷ trước khi gửi |
| `shipped`    | `delivered`               | Đơn vị vận chuyển báo giao thành công          |
| —            | —                         | `delivered`, `cancelled` là trạng thái cuối    |

- Chỉ đơn `success` mới xử lý giao; đơn `failed`/`cancelled`/`refunded` trả 409.
- Admin đổi ở trang chi tiết **Orders → View details → Fulfillment actions**,
  gọi `PATCH /orders/:id/fulfillment` (admin-only) với `status`, `carrier`,
  `trackingNumber`, `note` (`status` bắt buộc, còn lại tuỳ chọn).
- Mỗi bước lưu vào `fulfillmentHistory`; `shippedAt`/`deliveredAt` được set tự động.
- Bước `processing`/`shipped`/`delivered` phát Kafka `order.fulfillment.changed`
  để email-service gửi mail cho khách (kèm carrier + mã vận đơn).
- Hoàn tiền khi đơn còn `pending`/`processing` tự huỷ lượt giao; đơn đã
  `shipped`/`delivered` giữ nguyên trạng thái giao (thu hồi hàng là RMA riêng).
- Storefront hiển thị nhãn giao + mã vận đơn ở mục Orders.

---

## Bước 5 — Vòng lặp phát triển

| Bạn sửa gì                                                     | Cần làm gì                                                 |
| -------------------------------------------------------------- | ---------------------------------------------------------- |
| `apps/client`, `apps/admin` (`src`, `public`)                  | Không cần làm gì — bind mount + hot reload tự nhận         |
| Backend `apps/*-service/src`, `packages/*/src`                 | `docker compose build auth` (image dùng chung) rồi `up -d` |
| `apps/*/next.config.ts`, `tsconfig.json`, `postcss.config.mjs` | `docker compose restart client admin`                      |
| Thêm/bớt dependency (`package.json`, lockfile)                 | `docker compose build auth client admin` rồi `up -d`       |
| `docker-compose.yml`, `.env`                                   | `docker compose up -d`                                     |
| Prisma schema (`packages/product-db`)                          | `pnpm --filter @repo/product-db db:migrate`                |

Xem log:

```bash
docker compose logs -f product        # 1 service
docker compose logs -f                # tất cả
docker compose logs --tail=100 client
```

> Hot reload dùng polling (`WATCHPACK_POLLING=true`) vì bind mount trên macOS không
> phát inotify. Trang đầu tiên sau khi sửa có thể chậm hơn vài giây — bình thường.

> **Không chạy `pnpm dev` ở thư mục gốc** khi stack Docker đang bật: lệnh đó mở lại
> port 3002/3003/8000-8004 trên máy và sẽ báo `EADDRINUSE`.

---

## Bước 6 — Tắt / dọn dẹp

```bash
docker compose stop              # tắt, giữ nguyên dữ liệu + image
docker compose down              # xóa container, giữ volume (postgres/mongo/kafka/uploads)
docker compose down -v           # XÓA LUÔN dữ liệu trong volume — chỉ dùng khi muốn reset sạch
```

Dung lượng image có thể dọn bằng `docker image prune -f` (image cũ không còn dùng).

---

## Chế độ lai — chỉ backend trong Docker, frontend chạy `pnpm dev`

Khi cần debug frontend nhanh hơn (hot reload native, không polling):

```bash
docker compose up -d postgres mongo kafka auth product order payment chat social email
pnpm --filter client dev     # terminal 1 → http://localhost:3002
pnpm --filter admin dev      # terminal 2 → http://localhost:3003
```

Chế độ này dùng `.env` trong `apps/client`, `apps/admin` (đều là `localhost:8000-8004`)
và các biến server-only `*_SERVICE_URL` không được set → code tự fallback về `localhost`.

---

## Lỗi thường gặp

| Hiện tượng                                               | Nguyên nhân                                                                        | Cách sửa                                                                                     |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `kafka Exited (137)`                                     | Docker Desktop thiếu RAM (Kafka cần ~640MB)                                        | Tăng RAM cho Docker Desktop (Settings → Resources ≥ 8GB) rồi `docker compose up -d`          |
| `EADDRINUSE` / port đã dùng                              | `pnpm dev` cũ còn chạy, hoặc `mongod` chiếm 27017                                  | `lsof -tiTCP:3002 -sTCP:LISTEN \| xargs kill`; Mongo đã publish ở **27018** để tránh va chạm |
| `ECONNREFUSED auth:8003` trong log frontend              | Backend chưa healthy                                                               | `docker compose ps`, `docker compose logs auth`                                              |
| `X-Cache` luôn `MISS`                                    | Redis chưa lên / unhealthy — API vẫn chạy bình thường từ Postgres                  | `docker compose ps redis`, `docker compose logs redis`                                       |
| Trang 500 với `fetch failed` ở Server Component          | Thiếu biến `*_SERVICE_URL` server-side                                             | Kiểm tra `environment` của `client`/`admin` trong `docker-compose.yml`, rồi `up -d` lại      |
| `{"message":"Unknown service: ..."}` từ `/api/proxy/...` | Tên service trên URL sai (`product`, `order`, `payment`, `chat`, `social`, `auth`) | Dùng đúng tên; xem `app/api/proxy/[service]/route.ts`                                        |
| Đăng nhập 200 nhưng vẫn bị đá về sign-in                 | `JWT_SECRET` không khớp giữa `.env` gốc và `apps/*/.env`                           | So sánh 3 nơi, sửa rồi `docker compose restart client admin`                                 |
| Sửa code mà container không cập nhật                     | Bind mount chỉ áp cho frontend; backend COPY source lúc build                      | Frontend sửa trong `src`/`public`; backend `docker compose build auth` rồi `up -d`           |
| Mongo báo `Authentication failed`                        | `MONGO_URL` thiếu `?authSource=admin`                                              | Dùng đúng: `mongodb://admin:123456@mongo:27017/ecommerce?authSource=admin`                   |
| Admin không đăng nhập được vì chưa có tài khoản          | Chưa seed                                                                          | Chạy `seed:admin` ở Bước 3                                                                   |

---

## Ghi chú

- Không commit `.env` (đã gitignore). Không có secret nào nằm trong git.
- Image dùng chung: sửa `docker/backend.Dockerfile` ảnh hưởng 7 backend,
  `docker/frontend.Dockerfile` ảnh hưởng 2 frontend.
- Ảnh sản phẩm seed bởi E2E lưu URL tuyệt đối `http://localhost:3002/products/...`
  và đã được khai báo trong `remotePatterns` của `apps/*/next.config.ts`.
