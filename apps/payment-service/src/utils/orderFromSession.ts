import Stripe from "stripe";
import stripe from "./stripe";
import { producer } from "./kafka";

const buildShippingAddress = (session: Stripe.Checkout.Session) => {
  const shippingDetails =
    session.collected_information?.shipping_details ??
    (session as { shipping_details?: { address?: Stripe.Address | null } })
      .shipping_details;

  const address = shippingDetails?.address ?? session.customer_details?.address;

  if (!address) {
    return "";
  }

  return [
    address.line1,
    address.line2,
    address.city,
    address.state,
    address.postal_code,
    address.country,
  ]
    .filter(Boolean)
    .join(", ");
};

/**
 * Dựng đơn từ một Stripe Checkout Session đã thanh toán và phát
 * `payment.successful` cho order-service.
 *
 * Dùng chung cho webhook và cho lần trình duyệt quay về trang `/return`: ở môi
 * trường local, Stripe không gọi được webhook vào `localhost` nên nếu chỉ chờ
 * webhook thì khách bị trừ tiền mà không có đơn. Idempotent nhờ unique
 * `paymentSessionId` bên order-service (gọi 2 lần chỉ tạo 1 đơn).
 */
export const publishOrderForSession = async (
  session: Stripe.Checkout.Session,
) => {
  const lineItems = await stripe.checkout.sessions.listLineItems(session.id, {
    // Mở rộng product để đọc metadata size/màu/ảnh đã gắn lúc tạo session
    expand: ["data.price.product"],
  });

  const products = lineItems.data.map((item) => {
    const expandedProduct = item.price?.product;
    const metadata =
      expandedProduct && typeof expandedProduct === "object"
        ? "metadata" in expandedProduct
          ? expandedProduct.metadata
          : undefined
        : undefined;

    const productId = Number(metadata?.productId);

    return {
      productId: Number.isFinite(productId) ? productId : undefined,
      name: item.description,
      image: metadata?.image || undefined,
      size: metadata?.size || undefined,
      color: metadata?.color || undefined,
      quantity: item.quantity,
      price: item.price?.unit_amount,
    };
  });

  await producer.send("payment.successful", {
    value: {
      // Khoá chống trùng đơn (webhook + trang return có thể cùng chạy)
      paymentSessionId: session.id,
      userId: session.client_reference_id,
      email: session.customer_details?.email,
      amount: session.amount_total,
      status: session.payment_status === "paid" ? "success" : "failed",
      products,
      shippingAddress: buildShippingAddress(session),
      // Voucher (nếu có): mã đã gắn vào metadata lúc tạo phiên, số tiền giảm
      // do Stripe tính sẵn trong total_details (cent). voucherHoldId dùng để
      // chuyển lượt giữ thành đã dùng bên order-service.
      voucherCode: session.metadata?.voucherCode || undefined,
      voucherHoldId: session.metadata?.voucherHoldId || undefined,
      discountAmount: session.total_details?.amount_discount ?? 0,
    },
  });

  return products;
};
