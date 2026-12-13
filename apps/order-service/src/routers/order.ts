import { FastifyInstance, FastifyReply } from "fastify";
import { shouldBeAdmin, shouldBeUser } from "../middleware/authMiddleware";
import { Order } from "@repo/order-db";
import { startOfMonth, subMonths } from "date-fns";
import { OrderChartType } from "@repo/types";
import { changeOrderStatus, OrderStatusError } from "../utils/order";
import {
  changeFulfillmentStatus,
  FulfillmentError,
} from "../utils/fulfillment";

const sendStatusError = (reply: FastifyReply, error: unknown) => {
  if (error instanceof OrderStatusError) {
    return reply.status(error.statusCode).send({ message: error.message });
  }

  console.log("ORDER STATUS ERROR:", error);

  return reply
    .status(500)
    .send({ message: "Không thể cập nhật trạng thái đơn hàng!" });
};

const sendFulfillmentError = (reply: FastifyReply, error: unknown) => {
  if (error instanceof FulfillmentError) {
    return reply.status(error.statusCode).send({ message: error.message });
  }

  console.log("FULFILLMENT ERROR:", error);

  return reply
    .status(500)
    .send({ message: "Không thể cập nhật trạng thái giao hàng!" });
};

export const orderRoute = async (fastify: FastifyInstance) => {
  fastify.get(
    "/user-order",
    { preHandler: shouldBeUser },
    async (request, reply) => {
      const orders = await Order.find({ userId: request.userId });

      return reply.send(orders);
    },
  );

  fastify.get(
    "/orders",
    { preHandler: shouldBeAdmin },
    async (request, reply) => {
      const { limit } = request.query as { limit: number };
      const orders = await Order.find().limit(limit).sort({ createdAt: -1 });

      return reply.send(orders);
    },
  );

  // Chi tiết một đơn cho trang admin /orders/[id]. Đơn cũ vẫn đọc được nhờ
  // các field fulfillment là optional.
  fastify.get(
    "/orders/:id",
    { preHandler: shouldBeAdmin },
    async (request, reply) => {
      const { id } = request.params as { id: string };

      if (!/^[a-f\d]{24}$/i.test(id)) {
        return reply.status(404).send({ message: "Không tìm thấy đơn hàng!" });
      }

      const order = await Order.findById(id);

      if (!order) {
        return reply.status(404).send({ message: "Không tìm thấy đơn hàng!" });
      }

      return reply.send(order);
    },
  );

  // Admin đổi trạng thái giao hàng (pending → processing → shipped → delivered,
  // huỷ được khi chưa gửi). Chỉ đơn đã thanh toán mới đi tiếp; state machine
  // kiểm tra lại ở server chứ không tin nút trên UI.
  fastify.patch(
    "/orders/:id/fulfillment",
    { preHandler: shouldBeAdmin },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = (request.body ?? {}) as {
        status?: unknown;
        trackingNumber?: unknown;
        carrier?: unknown;
        note?: unknown;
      };

      try {
        const { changed, order } = await changeFulfillmentStatus({
          orderId: id,
          nextStatus: body.status,
          actorId: request.userId,
          trackingNumber: body.trackingNumber,
          carrier: body.carrier,
          note: body.note,
        });

        return reply.send({ changed, order });
      } catch (error) {
        return sendFulfillmentError(reply, error);
      }
    },
  );

  // Admin đổi trạng thái theo state machine (hiện dùng: cancel đơn failed,
  // refund đơn success). Chuyển không hợp lệ trả 409, trạng thái lạ trả 400.
  fastify.patch(
    "/orders/:id/status",
    { preHandler: shouldBeAdmin },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = (request.body ?? {}) as {
        status?: unknown;
        reason?: unknown;
      };

      try {
        const { changed, order } = await changeOrderStatus({
          orderId: id,
          nextStatus: body.status,
          actorRole: "admin",
          actorId: request.userId,
          reason: typeof body.reason === "string" ? body.reason : undefined,
          // Chuyển tiếp token admin để payment-service hoàn tiền trên Stripe
          authorization: request.headers.authorization,
        });

        return reply.send({ changed, order });
      } catch (error) {
        return sendStatusError(reply, error);
      }
    },
  );

  // Khách tự huỷ đơn chưa thanh toán của mình. Đơn đã trả tiền phải hoàn tiền
  // nên trả 409 kèm hướng dẫn.
  fastify.post(
    "/orders/:id/cancel",
    { preHandler: shouldBeUser },
    async (request, reply) => {
      const { id } = request.params as { id: string };

      try {
        const { changed, order } = await changeOrderStatus({
          orderId: id,
          nextStatus: "cancelled",
          actorRole: "user",
          actorId: request.userId,
          ownerId: request.userId,
        });

        return reply.send({ changed, order });
      } catch (error) {
        return sendStatusError(reply, error);
      }
    },
  );

  fastify.get(
    "/order-chart",
    { preHandler: shouldBeAdmin },
    async (request, reply) => {
      const now = new Date();
      const sixMonthsAgo = startOfMonth(subMonths(now, 5));

      // { month: "April", total: 73, successful: 190 },

      const raw = await Order.aggregate([
        {
          $match: {
            createdAt: { $gte: sixMonthsAgo, $lte: now },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: "$createdAt" },
              month: { $month: "$createdAt" },
            },
            total: { $sum: 1 },
            successful: {
              $sum: {
                $cond: [{ $eq: ["$status", "success"] }, 1, 0],
                // {
                //   "year": 2029,
                //   "month": 4,
                //   "total": 100009,
                //   "successful": 109
                // }
              },
            },
          },
        },
        {
          $project: {
            _id: 0,
            year: "$_id.year",
            month: "$_id.month",
            total: 1,
            successful: 1,
          },
        },
        {
          $sort: { year: 1, month: 1 },
        },
      ]);

      const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ];

      const result: OrderChartType[] = [];

      for (let i = 5; i >= 0; i--) {
        const d = subMonths(now, i);

        const year = d.getFullYear();

        const month = d.getMonth() + 1;

        const match = raw.find(
          (item) => item.year === year && item.month === month,
        );

        result.push({
          month: monthNames[month - 1] as string,
          total: match ? match.total : 0,
          successful: match ? match.successful : 0,
        });
      }

      return reply.send(result);
    },
  );
};
