import { db as Prisma } from "@repo/product-db";
import { StockCheckItemType, StockShortageType } from "@repo/types";
import { invalidateCache } from "./cache";

/**
 * Gộp các dòng giỏ hàng theo sản phẩm (cùng sản phẩm khác size/màu là 2 dòng)
 * để kiểm tra và trừ kho đúng tổng số lượng. Bỏ qua dòng không hợp lệ.
 */
export const normalizeStockItems = (items: unknown): StockCheckItemType[] => {
  if (!Array.isArray(items)) return [];

  const merged = new Map<number, number>();

  for (const item of items) {
    const productId = Number((item as { productId?: unknown })?.productId);
    const quantity = Number((item as { quantity?: unknown })?.quantity);

    if (!Number.isInteger(productId) || productId <= 0) continue;
    if (!Number.isInteger(quantity) || quantity <= 0) continue;

    merged.set(productId, (merged.get(productId) ?? 0) + quantity);
  }

  return [...merged].map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
};

const describeShortage = (shortage: StockShortageType) =>
  shortage.available > 0
    ? `Sản phẩm "${shortage.name}" chỉ còn ${shortage.available} sản phẩm!`
    : `Sản phẩm "${shortage.name}" đã hết hàng!`;

/** Kiểm tra tồn kho cho toàn bộ giỏ trước khi tạo phiên thanh toán. */
export const checkStock = async (items: StockCheckItemType[]) => {
  const ids = items.map((item) => item.productId);

  const products = await Prisma.orm.public.Product.where((product) =>
    product.id.in(ids),
  ).all();

  const byId = new Map(products.map((product) => [product.id, product]));

  const shortages: StockShortageType[] = [];

  for (const item of items) {
    const product = byId.get(item.productId);
    const available = Number(product?.stock ?? 0);

    if (!product || available < item.quantity) {
      shortages.push({
        productId: item.productId,
        name: product?.name ?? `#${item.productId}`,
        requested: item.quantity,
        available: product ? available : 0,
      });
    }
  }

  return {
    ok: shortages.length === 0,
    shortages,
    message: shortages.map(describeShortage).join(" "),
  };
};

/**
 * Trừ kho cho một đơn đã thanh toán, idempotent theo (orderId, productId):
 * Kafka giao lặp lại cùng message sẽ thấy StockMovement đã có và bỏ qua.
 *
 * Đọc sản phẩm với FOR UPDATE trong transaction để hai đơn cùng lúc không
 * cùng trừ về một số tồn kho âm. Nếu tồn kho thiếu do race (đã thanh toán),
 * chỉ trừ tối đa số còn lại và ghi log cảnh báo — không làm âm kho.
 */
export const applyOrderStock = async (
  orderId: string,
  items: StockCheckItemType[],
) => {
  const normalized = normalizeStockItems(items);
  let changed = 0;

  for (const item of normalized) {
    try {
      const result = await Prisma.transaction(async (tx) => {
        const existing = await tx.orm.public.StockMovement.where({
          orderId,
          productId: item.productId,
        }).first();

        if (existing) return "duplicate" as const;

        const product = await tx.orm.public.Product.where({
          id: item.productId,
        })
          .forUpdate()
          .first();

        if (!product) return "missing" as const;

        const available = Math.max(Number(product.stock) || 0, 0);
        const deducted = Math.min(available, item.quantity);

        // Ghi movement kể cả khi deducted = 0 để lần giao lặp sau bỏ qua.
        await tx.orm.public.StockMovement.create({
          orderId,
          productId: item.productId,
          quantity: deducted,
        });

        if (deducted > 0) {
          await tx.orm.public.Product.where({
            id: item.productId,
          }).update({
            stock: available - deducted,
            sold: (Number(product.sold) || 0) + deducted,
          });
        }

        if (deducted < item.quantity) {
          console.warn(
            `[stock] Thiếu hàng cho đơn ${orderId} / sản phẩm ${item.productId}: ` +
              `cần ${item.quantity}, còn ${available}`,
          );
        }

        return "applied" as const;
      });

      if (result === "applied") changed += 1;
      if (result === "missing") {
        console.warn(
          `[stock] Không tìm thấy sản phẩm ${item.productId} cho đơn ${orderId}`,
        );
      }
    } catch (error) {
      console.error(
        `[stock] Trừ kho thất bại cho đơn ${orderId} / sản phẩm ${item.productId}:`,
        error,
      );
    }
  }

  if (changed > 0) {
    await invalidateCache("products");
  }

  return changed;
};

/**
 * Hoàn kho cho đơn đã được hoàn tiền.
 *
 * Cộng lại đúng phần đã trừ, đọc từ StockMovement của đơn. Sau khi hoàn, phần
 * `quantity` của movement được đưa về 0 (nghĩa là "đã trừ còn hiệu lực"), nên
 * event hoàn tiền giao lặp hay bấm hoàn tiền hai lần đều không cộng kho hai lần.
 * Đơn chưa từng bị trừ kho (failed) không có movement nên hoàn tiền là no-op.
 */
export const restoreOrderStock = async (orderId: string) => {
  const movements = await Prisma.orm.public.StockMovement.where({
    orderId,
  }).all();

  let restored = 0;

  for (const movement of movements) {
    if (Number(movement.quantity) <= 0) continue;

    try {
      const result = await Prisma.transaction(async (tx) => {
        const current = await tx.orm.public.StockMovement.where({
          id: movement.id,
        })
          .forUpdate()
          .first();

        if (!current || Number(current.quantity) <= 0) {
          return "skipped" as const;
        }

        const quantity = Math.max(Number(current.quantity) || 0, 0);

        const product = await tx.orm.public.Product.where({
          id: current.productId,
        })
          .forUpdate()
          .first();

        if (!product) return "missing" as const;

        // Đánh dấu đã hoàn trước khi cộng kho, trong cùng transaction.
        await tx.orm.public.StockMovement.where({ id: current.id }).update({
          quantity: 0,
        });

        await tx.orm.public.Product.where({ id: current.productId }).update({
          stock: (Number(product.stock) || 0) + quantity,
          sold: Math.max((Number(product.sold) || 0) - quantity, 0),
        });

        return "restored" as const;
      });

      if (result === "restored") restored += 1;
      if (result === "missing") {
        console.warn(
          `[stock] Không tìm thấy sản phẩm ${movement.productId} để hoàn kho cho đơn ${orderId}`,
        );
      }
    } catch (error) {
      console.error(
        `[stock] Hoàn kho thất bại cho đơn ${orderId} / sản phẩm ${movement.productId}:`,
        error,
      );
    }
  }

  if (restored > 0) {
    await invalidateCache("products");
  }

  return restored;
};
