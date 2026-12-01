import { Order } from "@repo/order-db";
import { OrderType } from "@repo/types";
import { producer } from "./kafka";

export const createOrder = async (order: OrderType) => {
  const newOrder = new Order(order);

  try {
    const order = await newOrder.save();

    await producer.send("order.created", {
      value: {
        email: order.email,
        amount: order.amount,
        status: order.status,
      },
    });
  } catch (error) {
    // Trùng paymentSessionId nghĩa là đơn đã được tạo từ trước (webhook và
    // trang /return cùng chốt một session) → bỏ qua, không phải lỗi.
    if ((error as { code?: number }).code === 11000) {
      console.log("DUPLICATE ORDER, SKIPPED:", order.paymentSessionId);
      return;
    }

    console.log("ERROR: ", error);
    throw error;
  }
};
