import { consumer } from "./kafka";
import { applyOrderStock, normalizeStockItems } from "./stock";

export const runKafkaSubscriptions = async () => {
  await consumer.subscribe([
    {
      // order-service phát sau khi đơn đã thanh toán và lưu xong
      topicName: "order.stock",
      topicHandler: async (message) => {
        console.log("Received message: order.stock: ", message);

        const value = message.value as
          | { orderId?: unknown; items?: unknown }
          | null
          | undefined;

        const orderId = typeof value?.orderId === "string" ? value.orderId : "";

        if (!orderId) return;

        await applyOrderStock(orderId, normalizeStockItems(value?.items));
      },
    },
  ]);
};
