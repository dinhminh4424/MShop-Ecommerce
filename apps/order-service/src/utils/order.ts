import { Order } from "@repo/order-db";
import { OrderType } from "@repo/types";
import { producer } from "./kafka";
import { consumeVoucherHold } from "./voucher";

type PaymentSuccessfulOrder = OrderType & {
  // holdId của lượt voucher đã giữ khi tạo phiên Stripe (nếu có)
  voucherHoldId?: string;
};

export const createOrder = async (order: PaymentSuccessfulOrder) => {
  try {
    const saved = await new Order(order).save();

    // Tiêu thụ lượt voucher đã giữ lúc tạo phiên. Khách đã trả tiền nên lỗi ở
    // bước này chỉ ghi log, không được làm hỏng đơn.
    if (order.voucherHoldId) {
      try {
        await consumeVoucherHold({
          holdId: order.voucherHoldId,
          userId: saved.userId ?? "",
          sessionId: saved.paymentSessionId ?? undefined,
          orderId: String(saved._id),
        });
      } catch (error) {
        console.log("VOUCHER CONSUME ERROR:", error);
      }
    }

    // Trừ kho ở product-service; event lặp lại được chống trùng theo
    // (orderId, productId). Khách đã trả tiền nên lỗi Kafka chỉ ghi log.
    const stockItems = (saved.products ?? [])
      .filter((product) => Number(product.productId) > 0)
      .map((product) => ({
        productId: Number(product.productId),
        quantity: Number(product.quantity) || 0,
      }));

    if (stockItems.length > 0 && saved.status === "success") {
      try {
        await producer.send("order.stock", {
          value: { orderId: String(saved._id), items: stockItems },
        });
      } catch (error) {
        console.log("STOCK EVENT ERROR:", error);
      }
    }

    await producer.send("order.created", {
      value: {
        orderId: String(saved._id),
        email: saved.email,
        amount: saved.amount,
        status: saved.status,
        voucherCode: saved.voucherCode ?? "",
        discountAmount: saved.discountAmount ?? 0,
        shippingAddress: saved.shippingAddress,
        products: (saved.products ?? []).map((product) => ({
          name: product.name,
          quantity: product.quantity,
          price: product.price,
          size: product.size ?? "",
          color: product.color ?? "",
        })),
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
