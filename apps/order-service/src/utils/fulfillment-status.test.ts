import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  fulfillmentAfterRefund,
  normalizeFulfillmentStatus,
  transitionFulfillmentStatus,
} from "@repo/order-db";

/**
 * Test state machine giao hàng (thuần, không cần DB/Kafka). Trạng thái thanh
 * toán và trạng thái giao là hai trục riêng nên các luật dưới đây độc lập với
 * `order-status`.
 */

describe("transitionFulfillmentStatus — luồng hợp lệ", () => {
  test("đi đủ chuỗi pending → processing → shipped → delivered", () => {
    const steps = [
      ["pending", "processing"],
      ["processing", "shipped"],
      ["shipped", "delivered"],
    ] as const;

    for (const [from, to] of steps) {
      const result = transitionFulfillmentStatus(from, to);

      assert.equal(result.ok, true);
      assert.equal(result.ok && result.status, to);
      assert.equal(result.ok && result.changed, true);
    }
  });

  test("huỷ được khi chưa rời kho", () => {
    for (const from of ["pending", "processing"]) {
      const result = transitionFulfillmentStatus(from, "cancelled");

      assert.equal(result.ok, true);
      assert.equal(result.ok && result.status, "cancelled");
    }
  });

  test("chuyển sang chính nó là no-op, không ghi lịch sử", () => {
    for (const status of ["pending", "processing", "shipped", "delivered"]) {
      const result = transitionFulfillmentStatus(status, status);

      assert.equal(result.ok, true);
      assert.equal(result.ok && result.changed, false);
    }
  });
});

describe("transitionFulfillmentStatus — chặn chuyển sai", () => {
  test("không nhảy cóc pending → delivered", () => {
    const result = transitionFulfillmentStatus("pending", "delivered");

    assert.equal(result.ok, false);
    assert.equal(!result.ok && result.code, "invalid-transition");
  });

  test("đã giao/đã huỷ là trạng thái cuối", () => {
    for (const from of ["delivered", "cancelled"]) {
      const result = transitionFulfillmentStatus(from, "processing");

      assert.equal(result.ok, false);
      assert.equal(!result.ok && result.code, "invalid-transition");
    }
  });

  test("trạng thái lạ bị từ chối", () => {
    const result = transitionFulfillmentStatus("pending", "lost");

    assert.equal(result.ok, false);
    assert.equal(!result.ok && result.code, "unknown-status");
  });
});

describe("normalizeFulfillmentStatus — đơn cũ", () => {
  test("thiếu field hoặc giá trị lạ đều coi là pending", () => {
    for (const value of [undefined, null, "", "weird"]) {
      assert.equal(normalizeFulfillmentStatus(value), "pending");
    }
  });
});

describe("fulfillmentAfterRefund — hoàn tiền tác động lên giao hàng", () => {
  test("huỷ lượt giao nếu hàng chưa rời kho", () => {
    for (const value of [undefined, "pending", "processing"]) {
      assert.deepEqual(fulfillmentAfterRefund(value), {
        status: "cancelled",
        changed: true,
      });
    }
  });

  test("giữ nguyên nếu đã gửi/đã giao/đã huỷ", () => {
    for (const status of ["shipped", "delivered", "cancelled"] as const) {
      assert.deepEqual(fulfillmentAfterRefund(status), {
        status,
        changed: false,
      });
    }
  });
});
