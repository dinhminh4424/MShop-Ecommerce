import { Voucher } from "@repo/order-db";
import type { VoucherInputType } from "@repo/types";
import type { FastifyInstance } from "fastify";
import { shouldBeAdmin, shouldBeUser } from "../middleware/authMiddleware";
import {
  getVoucherUsageMap,
  parseVoucherInput,
  toVoucherDTO,
  validateVoucherForUser,
  VoucherError,
} from "../utils/voucher";

type IdParams = { id: string };
type ValidateBody = { code?: string; subtotal?: number };

export const voucherRoute = async (fastify: FastifyInstance) => {
  // Kiểm tra mã cho giỏ hàng hiện tại (storefront gọi trước khi thanh toán)
  fastify.post(
    "/vouchers/validate",
    { preHandler: shouldBeUser },
    async (request, reply) => {
      const body = (request.body ?? {}) as ValidateBody;

      try {
        const result = await validateVoucherForUser({
          code: typeof body.code === "string" ? body.code : "",
          subtotal: Number(body.subtotal),
          userId: request.userId as string,
        });

        return reply.send(result);
      } catch (error) {
        if (error instanceof VoucherError) {
          return reply.status(error.status).send({ message: error.message });
        }

        throw error;
      }
    },
  );

  // Danh sách voucher cho trang quản trị, kèm số lượt đã dùng
  fastify.get(
    "/vouchers",
    { preHandler: shouldBeAdmin },
    async (_request, reply) => {
      const [vouchers, usage] = await Promise.all([
        Voucher.find().sort({ createdAt: -1 }).lean(),
        getVoucherUsageMap(),
      ]);

      return reply.send(
        vouchers.map((voucher) =>
          toVoucherDTO(voucher, usage.get(voucher.code) ?? 0),
        ),
      );
    },
  );

  // Tạo voucher mới
  fastify.post(
    "/vouchers",
    { preHandler: shouldBeAdmin },
    async (request, reply) => {
      try {
        const fields = parseVoucherInput(
          (request.body ?? {}) as VoucherInputType,
        );
        const existing = await Voucher.exists({ code: fields.code });

        if (existing) {
          return reply
            .status(409)
            .send({ message: `Mã "${fields.code}" đã tồn tại!` });
        }

        const voucher = await Voucher.create(fields);

        return reply.status(201).send({
          message: "Đã tạo voucher! 🎉",
          voucher: toVoucherDTO(voucher),
        });
      } catch (error) {
        if (error instanceof VoucherError) {
          return reply.status(error.status).send({ message: error.message });
        }

        if ((error as { code?: number }).code === 11000) {
          return reply.status(409).send({ message: "Mã voucher đã tồn tại!" });
        }

        throw error;
      }
    },
  );

  // Cập nhật voucher
  fastify.put(
    "/vouchers/:id",
    { preHandler: shouldBeAdmin },
    async (request, reply) => {
      const { id } = request.params as IdParams;

      try {
        const voucher = await Voucher.findById(id).catch(() => null);

        if (!voucher) {
          return reply.status(404).send({ message: "Không tìm thấy voucher!" });
        }

        const fields = parseVoucherInput(
          (request.body ?? {}) as VoucherInputType,
        );

        const duplicated = await Voucher.exists({
          code: fields.code,
          _id: { $ne: voucher._id },
        });

        if (duplicated) {
          return reply
            .status(409)
            .send({ message: `Mã "${fields.code}" đã tồn tại!` });
        }

        Object.assign(voucher, fields);
        await voucher.save();

        const usage = await getVoucherUsageMap();

        return reply.send({
          message: "Đã cập nhật voucher! 🎉",
          voucher: toVoucherDTO(voucher, usage.get(voucher.code) ?? 0),
        });
      } catch (error) {
        if (error instanceof VoucherError) {
          return reply.status(error.status).send({ message: error.message });
        }

        if ((error as { code?: number }).code === 11000) {
          return reply.status(409).send({ message: "Mã voucher đã tồn tại!" });
        }

        throw error;
      }
    },
  );

  // Xoá voucher
  fastify.delete(
    "/vouchers/:id",
    { preHandler: shouldBeAdmin },
    async (request, reply) => {
      const { id } = request.params as IdParams;
      const deleted = await Voucher.findByIdAndDelete(id).catch(() => null);

      if (!deleted) {
        return reply.status(404).send({ message: "Không tìm thấy voucher!" });
      }

      return reply.send({ message: "Đã xoá voucher!" });
    },
  );
};
