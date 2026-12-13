import { orderServiceUrl, productServiceUrl } from "@/lib/service-url";
import { getSession } from "@/lib/session";
import CancelOrderButton from "@/components/Order/CancelOrderButton";
import OrderItemImage from "@/components/Order/OrderItemImage";
import { OrderType, ProductType } from "@repo/types";
import { ArrowRight, PackageOpen } from "lucide-react";
import { Metadata } from "next";
import Link from "next/link";
import React from "react";

export const metadata: Metadata = {
  title: "Your Orders",
};

const fetchOrders = async (): Promise<OrderType[]> => {
  const session = await getSession();
  const token = session?.token;

  if (!token) {
    return [];
  }

  try {
    const res = await fetch(`${orderServiceUrl}/user-order`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return [];
    }

    const data = await res.json();

    return Array.isArray(data) ? (data as OrderType[]) : [];
  } catch (error) {
    console.error("Failed to fetch orders:", error);
    return [];
  }
};

// Đơn hàng chỉ lưu tên/số lượng/giá của sản phẩm, nên ảnh và id được tra ngược
// từ catalog product-service theo tên sản phẩm.
const fetchProducts = async (): Promise<ProductType[]> => {
  try {
    const res = await fetch(`${productServiceUrl}/products`, {
      cache: "no-store",
    });

    if (!res.ok) {
      return [];
    }

    const data = await res.json();

    return Array.isArray(data.products) ? (data.products as ProductType[]) : [];
  } catch (error) {
    console.error("Failed to fetch products:", error);
    return [];
  }
};

type ProductSnapshot = {
  id?: number;
  image?: string;
};

// Khoá theo tên đã chuẩn hoá để so khớp với tên sản phẩm trong đơn
const buildProductIndex = (products: ProductType[]) => {
  const index = new Map<string, ProductSnapshot>();

  for (const product of products) {
    const images = (product.images ?? {}) as Record<string, string>;

    index.set(product.name.trim().toLowerCase(), {
      id: product.id,
      image: Object.values(images)[0],
    });
  }

  return index;
};

const formatAmount = (minorUnits?: number | null) => {
  return `$${((minorUnits ?? 0) / 100).toFixed(2)}`;
};

const formatDate = (date?: Date | string | null) => {
  return date ? new Date(date).toLocaleDateString("vi-VN") : "-";
};

// Nhãn + màu cho 4 trạng thái của state machine đơn hàng
type OrderStatusMeta = { label: string; className: string };

const ORDER_STATUS_META: Record<string, OrderStatusMeta> = {
  success: { label: "Success", className: "bg-green-100 text-green-700" },
  failed: { label: "Failed", className: "bg-red-100 text-red-600" },
  cancelled: { label: "Cancelled", className: "bg-gray-100 text-gray-600" },
  refunded: { label: "Refunded", className: "bg-blue-100 text-blue-700" },
};

const FALLBACK_STATUS_META: OrderStatusMeta = {
  label: "Unknown",
  className: "bg-gray-100 text-gray-600",
};

// Trạng thái GIAO HÀNG nằm ở trục riêng với thanh toán: đơn đã giao vẫn có
// thể bị hoàn tiền sau đó.
const FULFILLMENT_STATUS_META: Record<string, OrderStatusMeta> = {
  pending: { label: "Pending", className: "bg-amber-100 text-amber-700" },
  processing: {
    label: "Processing",
    className: "bg-purple-100 text-purple-700",
  },
  shipped: { label: "Shipped", className: "bg-sky-100 text-sky-700" },
  delivered: { label: "Delivered", className: "bg-green-100 text-green-700" },
  cancelled: { label: "Cancelled", className: "bg-gray-100 text-gray-600" },
};

// Newest order first, so a freshly placed order shows up at the top
const sortByNewest = (orders: OrderType[]) => {
  return [...orders].sort((a, b) => {
    const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;

    return dateB - dateA;
  });
};

const OrdersPage = async () => {
  const [fetchedOrders, products] = await Promise.all([
    fetchOrders(),
    fetchProducts(),
  ]);
  const orders = sortByNewest(fetchedOrders);
  const productIndex = buildProductIndex(products);

  if (orders.length === 0) {
    return (
      <div className="mt-16 flex justify-center">
        <div className="w-full max-w-md shadow-lg border-1 border-gray-100 rounded-lg p-8 flex flex-col items-center gap-6 text-center">
          <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center">
            <PackageOpen className="w-8 h-8 text-gray-400" />
          </div>
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-medium">No orders yet</h1>
            <p className="text-sm text-gray-500">
              Orders you place will show up here. Start shopping to fill this
              list up.
            </p>
          </div>
          <Link
            href="/"
            className="w-full bg-gray-800 hover:bg-gray-900 transition-all duration-300 text-white p-2 rounded-lg cursor-pointer flex items-center justify-center gap-2 font-medium"
          >
            Start shopping
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 mt-12">
      {/* TITLE */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-gray-200 pb-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-medium">Your Orders</h1>
          <p className="text-sm text-gray-500">
            {orders.length} {orders.length === 1 ? "order" : "orders"} placed
          </p>
        </div>
        <Link
          href="/"
          className="text-sm font-medium underline underline-offset-4 hover:text-gray-500 transition-all duration-300"
        >
          Continue shopping
        </Link>
      </div>

      {/* ORDERS */}
      <div className="flex flex-col gap-6">
        {orders.map((order) => {
          const status = order.status ?? "";
          const statusMeta = ORDER_STATUS_META[status] ?? FALLBACK_STATUS_META;
          // Đơn cũ chưa có fulfillmentStatus được coi là đang chờ xử lý.
          const fulfillmentStatus = order.fulfillmentStatus ?? "pending";
          const fulfillmentMeta =
            FULFILLMENT_STATUS_META[fulfillmentStatus] ?? FALLBACK_STATUS_META;
          const itemsCount =
            order.products?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

          return (
            <div
              key={order._id}
              className="shadow-lg border-1 border-gray-100 rounded-lg overflow-hidden"
            >
              {/* HEADER */}
              <div className="flex flex-wrap items-center justify-between gap-4 bg-gray-50 px-6 py-4">
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-gray-500">
                    Order ID
                  </span>
                  <span className="text-sm font-medium break-all">
                    {order._id}
                  </span>
                </div>
                <div className="flex items-center gap-6">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-gray-500">
                      Date
                    </span>
                    <span className="text-sm font-medium">
                      {formatDate(order.createdAt)}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${statusMeta.className}`}
                  >
                    {statusMeta.label}
                  </span>
                  {status === "failed" && (
                    <CancelOrderButton orderId={order._id} />
                  )}
                </div>
              </div>

              {/* BODY */}
              <div className="flex flex-col gap-4 px-6 py-5">
                {/* PRODUCTS */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span>Products</span>
                    <span>
                      {itemsCount} {itemsCount === 1 ? "item" : "items"}
                    </span>
                  </div>
                  {order.products?.map((product, index) => {
                    const snapshot = productIndex.get(
                      (product.name ?? "").trim().toLowerCase(),
                    );
                    // Đơn mới lưu sẵn ảnh/id/size/màu; đơn cũ chỉ có tên nên
                    // ảnh + id được tra từ catalog.
                    const image = product.image || snapshot?.image;
                    const productId = product.productId ?? snapshot?.id;
                    const unitPrice = Number(product.price ?? 0);

                    return (
                      <div
                        key={`${product.name}-${index}`}
                        className="flex items-center justify-between gap-4"
                      >
                        {/* IMAGE + INFO */}
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative w-14 h-[74px] shrink-0 rounded-md overflow-hidden bg-gray-100">
                            <OrderItemImage
                              src={image}
                              alt={product.name ?? "Product"}
                            />
                          </div>
                          <div className="flex flex-col gap-1 min-w-0">
                            {productId ? (
                              <Link
                                href={`/products/${productId}`}
                                className="text-sm font-medium truncate underline-offset-4 hover:underline"
                              >
                                {product.name}
                              </Link>
                            ) : (
                              <span className="text-sm font-medium truncate">
                                {product.name}
                              </span>
                            )}
                            <span className="text-xs text-gray-500">
                              {formatAmount(unitPrice)} × {product.quantity}
                            </span>
                            {(product.size || product.color) && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {product.size && (
                                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium uppercase text-gray-600">
                                    Size {product.size}
                                  </span>
                                )}
                                {product.color && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium capitalize text-gray-600">
                                    <span
                                      className="h-2 w-2 rounded-full border border-gray-300"
                                      style={{ backgroundColor: product.color }}
                                    />
                                    {product.color}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                        <span className="text-sm font-medium shrink-0">
                          {formatAmount(unitPrice * product.quantity)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <hr className="border-gray-100" />

                {/* SHIPPING + TOTAL */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2 text-sm">
                      <span className="text-gray-500">Shipping to</span>
                      <span className="font-medium">
                        {order.shippingAddress || "-"}
                      </span>
                    </div>
                    {status === "success" && (
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="text-gray-500">Delivery</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${fulfillmentMeta.className}`}
                        >
                          {fulfillmentMeta.label}
                        </span>
                        {(order.carrier || order.trackingNumber) && (
                          <span className="text-xs text-gray-500">
                            {[order.carrier, order.trackingNumber]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <div className="flex flex-col items-end">
                      {order.discountAmount ? (
                        <span className="text-xs text-green-600">
                          {`Giảm giá${order.voucherCode ? ` (${order.voucherCode})` : ""}: -${formatAmount(order.discountAmount)}`}
                        </span>
                      ) : null}
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-gray-500">Total</span>
                        <span className="text-lg font-semibold">
                          {formatAmount(order.amount || 0)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default OrdersPage;
