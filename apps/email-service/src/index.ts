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
    ]);

    await consumer.run();
  } catch (error) {
    console.log("ERROR: ", error);
    process.exit(1);
  }
};

start();
