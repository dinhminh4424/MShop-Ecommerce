import mongoose, { InferSchemaType, model } from "mongoose";
import { FULFILLMENT_STATUSES } from "./order-fulfillment-status";
import { ORDER_STATUSES } from "./order-status";
const { Schema } = mongoose;

const OrderSchema = new Schema(
  {
    userId: {
      type: String,
      require: true,
    }, // String is shorthand for {type: String}
    email: {
      type: String,
      require: true,
    },
    amount: {
      type: Number,
      require: true,
    },
    // Mã giảm giá đã dùng và số tiền giảm thật Stripe áp dụng (cent).
    // Đơn cũ chưa có hai field này vẫn đọc được.
    voucherCode: {
      type: String,
    },
    discountAmount: {
      type: Number,
    },
    // Khoá chống trùng đơn: webhook và trang /return có thể cùng chốt 1 session.
    // sparse để đơn cũ (chưa có field) không bị coi là trùng nhau.
    paymentSessionId: {
      type: String,
      unique: true,
      sparse: true,
    },
    // Mã hoàn tiền Stripe và thời điểm hoàn. Chỉ có ở đơn đã hoàn tiền;
    // đơn cũ chưa có hai field này vẫn đọc được.
    refundId: {
      type: String,
    },
    refundedAt: {
      type: Date,
    },
    // Trạng thái GIAO HÀNG, tách khỏi trạng thái thanh toán: đơn có thể giao
    // xong rồi mới hoàn tiền. Đơn cũ chưa có field này được coi là `pending`.
    fulfillmentStatus: {
      type: String,
      enum: [...FULFILLMENT_STATUSES],
    },
    // Thông tin vận chuyển, điền dần khi đơn được giao cho đơn vị vận chuyển.
    trackingNumber: {
      type: String,
    },
    carrier: {
      type: String,
    },
    shippedAt: {
      type: Date,
    },
    deliveredAt: {
      type: Date,
    },
    // Nhật ký từng bước giao hàng (ai đổi, lúc nào, ghi chú) để đối soát.
    fulfillmentHistory: {
      type: [
        {
          status: {
            type: String,
            enum: [...FULFILLMENT_STATUSES],
            required: true,
          },
          at: {
            type: Date,
            required: true,
            default: Date.now,
          },
          by: {
            type: String,
          },
          note: {
            type: String,
          },
        },
      ],
      default: [],
    },
    status: {
      type: String,
      require: true,
      enum: [...ORDER_STATUSES],
    },
    // Nhật ký chuyển trạng thái (ai đổi, lúc nào, vì sao) để đối soát khiếu
    // nại hoàn tiền. Đơn cũ chưa có mảng này vẫn đọc được.
    statusHistory: {
      type: [
        {
          status: {
            type: String,
            enum: [...ORDER_STATUSES],
            required: true,
          },
          at: {
            type: Date,
            required: true,
            default: Date.now,
          },
          by: {
            type: String,
          },
          reason: {
            type: String,
          },
        },
      ],
      default: [],
    },
    products: {
      type: [
        {
          // Ảnh chụp sản phẩm tại thời điểm đặt hàng; các field dưới là tuỳ chọn
          // để đơn cũ (chưa lưu) vẫn đọc được.
          productId: {
            type: Number,
          },
          name: {
            type: String,
            required: true,
          },
          image: {
            type: String,
          },
          size: {
            type: String,
          },
          color: {
            type: String,
          },
          quantity: {
            type: Number,
            required: true,
          },
          price: {
            type: Number,
            required: true,
          },
        },
      ],
      required: true,
    },
    shippingAddress: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

export type OrderSchemaType = InferSchemaType<typeof OrderSchema>;

export const Order = model<OrderSchemaType>("Order", OrderSchema);
