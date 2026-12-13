import { createConsumer, createKafkaClient } from "@repo/kafka";
import sendMail from "./utils/mailer";

const kafka = createKafkaClient("email-service");
const consumer = createConsumer(kafka, "email-service");

type OrderCreatedProduct = {
  name: string;
  quantity: number;
  price: number;
  size?: string;
  color?: string;
};

/** Payload `order.created` do order-service phát (tiền tính bằng cent). */
type OrderCreatedMessage = {
  orderId?: string;
  email?: string;
  /** Tổng khách đã trả sau giảm giá */
  amount?: number;
  status?: string;
  voucherCode?: string;
  /** Số tiền voucher đã giảm */
  discountAmount?: number;
  shippingAddress?: string;
  products?: OrderCreatedProduct[];
};

const formatMoney = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** Payload `order.fulfillment.changed` do order-service phát khi đổi bước giao. */
type OrderFulfillmentMessage = {
  orderId?: string;
  email?: string;
  fulfillmentStatus?: string;
  trackingNumber?: string;
  carrier?: string;
  shippingAddress?: string;
};

/**
 * Nội dung theo từng bước giao. Bước `cancelled` không có mục trong bảng nên
 * không gửi mail — huỷ đơn (kèm hoàn tiền) do luồng thanh toán thông báo.
 */
const FULFILLMENT_CONTENT: Record<string, { subject: string; line: string }> = {
  processing: {
    subject: "Đơn hàng của bạn đang được chuẩn bị",
    line: "đang được chuẩn bị và sẽ sớm được giao cho đơn vị vận chuyển.",
  },
  shipped: {
    subject: "Đơn hàng của bạn đã được giao cho vận chuyển",
    line: "đã được giao cho đơn vị vận chuyển.",
  },
  delivered: {
    subject: "Đơn hàng của bạn đã giao thành công",
    line: "đã được giao thành công.",
  },
};

/** Trả `null` khi bước giao không cần gửi mail. */
const buildFulfillmentEmail = (order: OrderFulfillmentMessage) => {
  const content = FULFILLMENT_CONTENT[order.fulfillmentStatus ?? ""];

  if (!content) return null;

  const orderLabel = order.orderId ? ` #${order.orderId}` : "";
  const lines = [
    "Xin chào,",
    "",
    `Đơn hàng${orderLabel} của bạn ${content.line}`,
  ];

  if (order.carrier) {
    lines.push("", `Đơn vị vận chuyển: ${order.carrier}`);
  }

  if (order.trackingNumber) {
    lines.push(`Mã vận đơn: ${order.trackingNumber}`);
  }

  if (order.shippingAddress) {
    lines.push("", `Giao đến: ${order.shippingAddress}`);
  }

  if (order.fulfillmentStatus === "delivered") {
    lines.push("", "Cảm ơn bạn đã mua sắm!");
  } else {
    lines.push("", "Bạn có thể theo dõi trạng thái đơn trong mục Orders.");
  }

  return {
    subject: `${content.subject}${orderLabel}`,
    text: lines.join("\n"),
  };
};

const buildOrderEmail = (order: OrderCreatedMessage) => {
  const amount = Number(order.amount ?? 0);
  const discount = Number(order.discountAmount ?? 0);
  const subtotal = amount + discount;
  const products = order.products ?? [];
  const isSuccess = order.status === "success";

  const lines = [
    "Xin chào,",
    "",
    `Đơn hàng${order.orderId ? ` #${order.orderId}` : ""} của bạn đã được ghi nhận${
      isSuccess ? "" : " (thanh toán chưa thành công)"
    }.`,
    "",
  ];

  if (products.length > 0) {
    lines.push("Sản phẩm:");

    for (const product of products) {
      const variant = [product.size, product.color].filter(Boolean).join("/");
      const lineTotal =
        Number(product.price ?? 0) * Number(product.quantity ?? 0);

      lines.push(
        `- ${product.name}${variant ? ` (${variant})` : ""} x${
          product.quantity
        }: ${formatMoney(lineTotal)}`,
      );
    }

    lines.push("");
  }

  lines.push(`Tạm tính: ${formatMoney(subtotal)}`);

  if (discount > 0) {
    lines.push(
      `Giảm giá${order.voucherCode ? ` (${order.voucherCode})` : ""}: -${formatMoney(discount)}`,
    );
  }

  lines.push(`Tổng thanh toán: ${formatMoney(amount)}`);

  if (order.shippingAddress) {
    lines.push("", `Giao đến: ${order.shippingAddress}`);
  }

  lines.push("", "Cảm ơn bạn đã mua sắm!");

  return {
    subject: isSuccess
      ? `Đơn hàng${order.orderId ? ` #${order.orderId}` : ""} đã được xác nhận`
      : "Đơn hàng của bạn chưa thanh toán thành công",
    text: lines.join("\n"),
  };
};

const start = async () => {
  try {
    await consumer.connect();

    await consumer.subscribe([
      {
        topicName: "user.created",
        topicHandler: async (message) => {
          const { email, username } = message.value;
          if (email) {
            await sendMail({
              email: email,
              subject: "Welcome to E-commerce App ",
              text: `Welcome ${username}. You account been created!`,
            });
          }
        },
      },
      {
        topicName: "order.created",
        topicHandler: async (message) => {
          const order = message.value as OrderCreatedMessage;

          if (!order?.email) {
            return;
          }

          const { subject, text } = buildOrderEmail(order);

          await sendMail({ email: order.email, subject, text });
        },
      },
      {
        topicName: "order.fulfillment.changed",
        topicHandler: async (message) => {
          const order = message.value as OrderFulfillmentMessage;

          if (!order?.email) {
            return;
          }

          const email = buildFulfillmentEmail(order);

          if (!email) {
            return;
          }

          await sendMail({
            email: order.email,
            subject: email.subject,
            text: email.text,
          });
        },
      },
    ]);

    await consumer.run();
  } catch (error) {
    console.log("ERROR: ", error);
    process.exit(1);
  }
};

start();
