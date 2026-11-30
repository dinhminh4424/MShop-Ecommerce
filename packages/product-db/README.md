# Hướng Dẫn Sử Dụng & Migration Database (@repo/product-db)

Tài liệu này hướng dẫn chi tiết quy trình làm việc với Database (PostgreSQL & Prisma 8) trong monorepo, cách thêm bảng mới, sửa cột, migrate dữ liệu và sử dụng trong các service (như `apps/product-service`).

---

## 🚀 1. Quy Trình 5 Bước: Thêm Bảng, Sửa Cột, Đổi Kiểu Dữ Liệu

Mỗi khi có bất kỳ thay đổi nào liên quan đến cấu trúc Database, bạn thực hiện lần lượt theo 5 bước sau:

```mermaid
graph TD
    A["1. Sửa contract.prisma"] --> B["2. pnpm contract:emit"]
    B --> C["3. pnpm migration:plan"]
    C -->|Nếu có đổi kiểu/mất dữ liệu| D["3b. Điền SQL vào migration.ts & self-emit"]
    C -->|Nếu thêm bảng/cột mới an toàn| E["4. pnpm db:migrate"]
    D --> E
    E --> F["5. Export types trong index.ts"]
```

### Bước 1: Khai báo Schema trong `contract.prisma`
Mở file [src/prisma/contract.prisma](file:///Users/minhdinh/Documents/MinhDinh/MtikCode/E-Commerce/packages/product-db/src/prisma/contract.prisma) để thêm model hoặc sửa trường.

*Ví dụ thêm model mới:*
```prisma
model Order {
  id          Int               @id @default(autoincrement())
  total       Decimal
  status      String            @default("pending")
  createdAt   TimestamptzString @default(now())
  updatedAt   temporal.updatedAtString()
}
```

---

### Bước 2: Sinh Contract & Type Definition (`contract:emit`)
Mở Terminal tại thư mục `packages/product-db` (hoặc dùng `--filter @repo/product-db` từ thư mục gốc):

```bash
pnpm contract:emit
```
> **Tác dụng:** Cập nhật lại file `contract.json` và tái tạo toàn bộ types TypeScript trong `contract.d.ts`.

---

### Bước 3: Lập kế hoạch Migration (`migration:plan`)
Chạy lệnh:
```bash
pnpm migration:plan
```

* **Trường hợp A (Thêm bảng mới, thêm cột mới an toàn):**
  Prisma sẽ tự động phân tích và tạo migration xong ngay. Bạn có thể bỏ qua bước 3b và chuyển thẳng sang **Bước 4**.

* **Trường hợp B (Đổi kiểu cột như `Int` -> `Decimal`, xóa cột/bảng có dữ liệu):**
  Terminal sẽ hỏi xác nhận: `(convert ... or delete)`.
  1. Gõ `convert` và nhấn Enter.
  2. Prisma sẽ tạo file migration chứa `placeholder(...)` tại `migrations/app/<ngày_giờ>_migration/migration.ts`.
  3. Mở file `migration.ts` đó lên, thay `placeholder` bằng cú pháp SQL cast (ví dụ: `using: '"price"::numeric'`).
  4. Chạy lệnh tự phát sinh:
     ```bash
     node migrations/app/<thư_mục_migration_vừa_tạo>/migration.ts
     ```
     *(Lệnh này sẽ ghi câu lệnh SQL chuẩn vào `ops.json`).*

---

### Bước 4: Áp dụng vào PostgreSQL (`db:migrate`)
Chạy lệnh:
```bash
pnpm db:migrate
```
> **Tác dụng:** Thực thi các câu lệnh SQL vào PostgreSQL thật. Database sẽ chính thức được cập nhật cấu trúc mới.

*Kiểm tra trạng thái đồng bộ:*
```bash
pnpm migration:status
```
*(Nếu hiển thị `✔ Up to date` là database đã hoàn toàn khớp 100%).*

---

### Bước 5: Export Type để sử dụng bên ngoài (Khi thêm bảng mới)
Mở file [src/index.ts](file:///Users/minhdinh/Documents/MinhDinh/MtikCode/E-Commerce/packages/product-db/src/index.ts) để export kiểu dữ liệu của bảng mới:

```typescript
import type { Models, FieldInputTypes } from "./prisma/contract.d";

export { db } from "./prisma/db";
export type { Contract } from "./prisma/contract.d";

// Model cũ
export type Product = Models.public_Product;
export type Category = Models.public_Category;
export type ProductInput = FieldInputTypes["public"]["Product"];
export type CategoryInput = FieldInputTypes["public"]["Category"];

// Thêm Model mới (Ví dụ Order):
export type Order = Models.public_Order;
export type OrderInput = FieldInputTypes["public"]["Order"];
```

---

## 📚 2. Giải Thích Các Kiểu Dữ Liệu (Types)

| Tên Type | Bản chất | Dùng khi nào? | Ví dụ trong code |
| :--- | :--- | :--- | :--- |
| **`Product`**, **`Category`** | **Output Type** (Bản ghi hoàn chỉnh đọc từ Database) | Dùng để định kiểu cho dữ liệu trả về client | `const item: Product = await db.orm.public.Product.find(...)` |
| **`ProductInput`**, **`CategoryInput`** | **Input Type** (Dữ liệu đầu vào để ghi vào Database) | Dùng để ép kiểu cho `req.body` khi Tạo / Sửa | `const body: ProductInput = req.body;` |

---

## 💻 3. Hướng Dẫn Sử Dụng Trong Controller (`product-service`)

Trong [apps/product-service/src/controllers/product.controller.ts](file:///Users/minhdinh/Documents/MinhDinh/MtikCode/E-Commerce/apps/product-service/src/controllers/product.controller.ts):

```typescript
import { Request, Response } from "express";
import { db, Product, ProductInput } from "@repo/product-db";

// 1. Tạo sản phẩm mới (Create)
export const createProduct = async (req: Request, res: Response) => {
  try {
    const payload: ProductInput = req.body;
    const newProduct = await db.orm.public.Product.create(payload);

    res.status(201).json({
      message: "Tạo sản phẩm thành công! 🎉",
      product: newProduct,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Lỗi tạo sản phẩm" });
  }
};

// 2. Lấy danh sách sản phẩm (Get All)
export const getProducts = async (_req: Request, res: Response) => {
  try {
    const products: Product[] = await db.orm.public.Product.all();
    res.status(200).json(products);
  } catch (error) {
    res.status(500).json({ message: "Lỗi lấy danh sách sản phẩm" });
  }
};
```

---

## ⚡ 4. Bảng Tổng Hợp Lệnh CLI

Chạy tại thư mục `packages/product-db`:

| Lệnh | Ý nghĩa |
| :--- | :--- |
| `pnpm contract:emit` | Sinh lại `contract.json` và `contract.d.ts` từ `contract.prisma` |
| `pnpm migration:plan` | Lập kế hoạch thay đổi Database (sinh file migration) |
| `pnpm db:migrate` | Chạy migration đẩy cấu trúc mới vào PostgreSQL |
| `pnpm migration:status`| Kiểm tra xem Database đã đồng bộ với Schema chưa |
| `pnpm check-types` | Kiểm tra lỗi TypeScript toàn bộ package |


## ⚡5 Tài khoản admin mặc định đã seed: admin@ecom.dev / Admin@12345