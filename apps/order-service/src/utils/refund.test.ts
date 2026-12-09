import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { OrderStatusError } from "./order-errors";
import { assertRefundable } from "./refund";

/**
 * Test điều kiện hoàn tiền. Chỉ test phần thuần (không gọi Stripe/HTTP) để
 * chạy nhanh, không cần hạ tầng.
 */

describe("assertRefundable — đơn được phép hoàn tiền", () => {
  test("đơn đã thanh toán và có phiên Stripe", () => {
    assert.doesNotThrow(() =>
      assertRefundable({
        status: "success",
        paymentSessionId: "cs_test_a1",
      }),
    );
  });
});

describe("assertRefundable — chặn đơn không thể hoàn", () => {
  test("đơn chưa thanh toán (failed) bị chặn với 409", () => {
    assert.throws(
      () =>
        assertRefundable({
          status: "failed",
          paymentSessionId: "cs_test_a1",
        }),
      (error: unknown) =>
        error instanceof OrderStatusError && error.statusCode === 409,
    );
  });

  test("đơn đã huỷ/đã hoàn không hoàn lại được", () => {
    for (const status of ["cancelled", "refunded"]) {
      assert.throws(
        () => assertRefundable({ status, paymentSessionId: "cs_test_a1" }),
        (error: unknown) =>
          error instanceof OrderStatusError && error.statusCode === 409,
      );
    }
  });

  test("đơn không có phiên thanh toán bị chặn với 409", () => {
    for (const paymentSessionId of [undefined, null, ""]) {
      assert.throws(
        () => assertRefundable({ status: "success", paymentSessionId }),
        (error: unknown) =>
          error instanceof OrderStatusError && error.statusCode === 409,
      );
    }
  });
});
