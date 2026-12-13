import { Badge } from "@/components/ui/badge";
import { orderServiceUrl } from "@/lib/service-url";
import { getSession } from "@/lib/session";
import { OrderType } from "@repo/types";
import { ArrowLeft, Package } from "lucide-react";
import Link from "next/link";
import OrderFulfillmentActions from "./OrderFulfillmentActions";

const getOrder = async (id: string): Promise<OrderType | null> => {
  try {
    const session = await getSession();

    if (!session) return null;

    const res = await fetch(`${orderServiceUrl}/orders/${id}`, {
      headers: {
        Authorization: `Bearer ${session.token}`,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      console.log(`order-service /orders/${id} responded with ${res.status}`);

      return null;
    }

    return (await res.json()) as OrderType;
  } catch (error) {
    console.log("ERROR: ", error);

    return null;
  }
};

const formatAmount = (minorUnits?: number | null) =>
  `$${((minorUnits ?? 0) / 100).toFixed(2)}`;

const formatDateTime = (date?: Date | string | null) =>
  date
    ? new Date(date).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "-";

const PAYMENT_BADGE_CLASS: Record<string, string> = {
  success: "bg-green-500/15 text-green-700",
  failed: "bg-red-500/15 text-red-700",
  cancelled: "bg-gray-500/15 text-gray-700",
  refunded: "bg-blue-500/15 text-blue-700",
};

const FULFILLMENT_LABEL: Record<string, string> = {
  pending: "Pending",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const FULFILLMENT_BADGE_CLASS: Record<string, string> = {
  pending: "bg-amber-500/15 text-amber-700",
  processing: "bg-purple-500/15 text-purple-700",
  shipped: "bg-sky-500/15 text-sky-700",
  delivered: "bg-green-500/15 text-green-700",
  cancelled: "bg-gray-500/15 text-gray-700",
};

/**
 * Chi tiết đơn dành cho admin: xem đủ sản phẩm, thanh toán, giao hàng và bấm
 * chuyển bước giao. Trạng thái giao tách khỏi trạng thái thanh toán nên đơn đã
 * giao vẫn hoàn tiền được.
 */
const SingleOrderPage = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  const { id } = await params;
  const order = await getOrder(id);

  if (!order) {
    return (
      <div className="flex flex-col items-center gap-4 py-24 text-center">
        <Package className="h-10 w-10 text-muted-foreground" />
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold">Order not found</h1>
          <p className="text-sm text-muted-foreground">
            The order may have been deleted, or you are not signed in as admin.
          </p>
        </div>
        <Link
          href="/orders"
          className="text-sm font-medium underline underline-offset-4"
        >
          Back to orders
        </Link>
      </div>
    );
  }

  const paymentStatus = order.status ?? "";
  const fulfillmentStatus = order.fulfillmentStatus ?? "pending";
  const products = order.products ?? [];
  const fulfillmentHistory = order.fulfillmentHistory ?? [];

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/orders"
        className="flex w-max items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to orders
      </Link>

      {/* HEADER */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">Order detail</h1>
          <span className="break-all font-mono text-xs text-muted-foreground">
            {order._id}
          </span>
          <span className="text-sm text-muted-foreground">
            {order.email} · {formatDateTime(order.createdAt)}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-md px-2 py-1 text-xs font-medium ${
              PAYMENT_BADGE_CLASS[paymentStatus] ?? "bg-gray-500/15"
            }`}
          >
            Payment: {paymentStatus || "-"}
          </span>
          <span
            className={`rounded-md px-2 py-1 text-xs font-medium ${
              FULFILLMENT_BADGE_CLASS[fulfillmentStatus] ?? "bg-gray-500/15"
            }`}
          >
            Fulfillment:{" "}
            {FULFILLMENT_LABEL[fulfillmentStatus] ?? fulfillmentStatus}
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* LEFT: PRODUCTS + TIMELINE */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          <section className="rounded-lg border p-5">
            <h2 className="mb-4 text-sm font-semibold">Products</h2>
            <div className="flex flex-col divide-y">
              {products.map((product, index) => {
                const variant = [product.size, product.color]
                  .filter(Boolean)
                  .join(" / ");

                return (
                  <div
                    key={`${product.name}-${index}`}
                    className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-col gap-1">
                      <span className="text-sm font-medium">
                        {product.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatAmount(product.price)} × {product.quantity}
                        {variant ? ` · ${variant}` : ""}
                      </span>
                    </div>
                    <span className="text-sm font-medium">
                      {formatAmount(
                        Number(product.price ?? 0) *
                          Number(product.quantity ?? 0),
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-lg border p-5">
            <h2 className="mb-4 text-sm font-semibold">Fulfillment history</h2>
            {fulfillmentHistory.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No fulfillment events yet.
              </p>
            ) : (
              <ol className="flex flex-col gap-3">
                {fulfillmentHistory.map((entry, index) => (
                  <li key={`${entry.status}-${index}`} className="flex gap-3">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">
                        {FULFILLMENT_LABEL[entry.status ?? ""] ?? entry.status}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(entry.at)}
                        {entry.by ? ` · by ${entry.by}` : ""}
                      </span>
                      {entry.note ? (
                        <span className="text-xs text-muted-foreground">
                          {entry.note}
                        </span>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {/* RIGHT: SUMMARY + ACTIONS */}
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-3 rounded-lg border p-5">
            <h2 className="text-sm font-semibold">Payment</h2>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Total</span>
              <span className="font-semibold">
                {formatAmount(order.amount)}
              </span>
            </div>
            {order.discountAmount ? (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  Discount{order.voucherCode ? ` (${order.voucherCode})` : ""}
                </span>
                <span className="text-green-600">
                  -{formatAmount(order.discountAmount)}
                </span>
              </div>
            ) : null}
            {order.refundId ? (
              <div className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">Stripe refund</span>
                <span className="break-all font-mono text-xs">
                  {order.refundId}
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatDateTime(order.refundedAt)}
                </span>
              </div>
            ) : null}
          </section>

          <section className="flex flex-col gap-2 rounded-lg border p-5">
            <h2 className="text-sm font-semibold">Shipping</h2>
            <p className="text-sm">{order.shippingAddress || "-"}</p>
            {order.carrier || order.trackingNumber ? (
              <div className="flex flex-col gap-1 text-sm">
                {order.carrier ? (
                  <span className="text-muted-foreground">
                    Carrier: {order.carrier}
                  </span>
                ) : null}
                {order.trackingNumber ? (
                  <span className="break-all font-mono text-xs">
                    {order.trackingNumber}
                  </span>
                ) : null}
              </div>
            ) : null}
          </section>

          <section className="flex flex-col gap-3 rounded-lg border p-5">
            <h2 className="text-sm font-semibold">Fulfillment actions</h2>
            <OrderFulfillmentActions
              orderId={order._id}
              paymentStatus={paymentStatus}
              fulfillmentStatus={fulfillmentStatus}
              trackingNumber={order.trackingNumber ?? ""}
              carrier={order.carrier ?? ""}
            />
          </section>
        </div>
      </div>
    </div>
  );
};

export default SingleOrderPage;
