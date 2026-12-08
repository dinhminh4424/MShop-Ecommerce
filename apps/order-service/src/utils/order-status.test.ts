import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  ORDER_STATUSES,
  ORDER_STATUS_TRANSITIONS,
  canTransitionOrderStatus,
  isOrderStatus,
  isTerminalOrderStatus,
  transitionOrderStatus,
  type OrderStatus,
} from "@repo/order-db";

/**
 * Test state machine trạng thái đơn. Chỉ test phần thuần (không DB/Kafka) để
 * chạy nhanh, không cần hạ tầng: mọi quy tắc chuyển trạng thái đều nằm trong
 * `transitionOrderStatus`.
 */

const allowed = (from: OrderStatus, to: OrderStatus) =>
  ORDER_STATUS_TRANSITIONS[from].includes(to);

describe("transitionOrderStatus — chuyển hợp lệ", () => {
  test("đơn đã thanh toán được hoàn tiền", () => {
    const result = transitionOrderStatus("success", "refunded");

    assert.deepEqual(result, {
      ok: true,
      status: "refunded",
      changed: true,
    });
  });

  test("đơn chưa thanh toán được huỷ", () => {
    const result = transitionOrderStatus("failed", "cancelled");

    assert.deepEqual(result, {
      ok: true,
      status: "cancelled",
      changed: true,
    });
  });
});

describe("transitionOrderStatus — idempotent (giao lặp webhook/Kafka)", () => {
  for (const status of ORDER_STATUSES) {
    test(`${status} → ${status} là no-op, không ghi nhận thay đổi`, () => {
      const result = transitionOrderStatus(status, status);

      assert.equal(result.ok, true);

      if (!result.ok) return;

      assert.equal(result.status, status);
      assert.equal(result.changed, false);
    });
  }
});

describe("transitionOrderStatus — chuyển không hợp lệ bị chặn", () => {
  const rejected: Array<[unknown, unknown]> = [
    // Đã trả tiền thì không được "huỷ" để tiền treo ở cổng thanh toán
    ["success", "cancelled"],
    // Không hạ cấp đơn đã thanh toán thành thất bại
    ["success", "failed"],
    // Đơn thất bại không tự thành công (mỗi lần thanh toán là một đơn mới)
    ["failed", "success"],
    ["failed", "refunded"],
    // Hai trạng thái cuối không đi tiếp
    ["cancelled", "success"],
    ["cancelled", "refunded"],
    ["cancelled", "failed"],
    ["refunded", "success"],
    ["refunded", "cancelled"],
    ["refunded", "failed"],
  ];

  for (const [from, to] of rejected) {
    test(`${String(from)} → ${String(to)} trả lỗi invalid-transition`, () => {
      const result = transitionOrderStatus(from, to);

      assert.equal(result.ok, false);

      if (result.ok) return;

      assert.equal(result.code, "invalid-transition");
      assert.equal(result.from, from);
      assert.equal(result.to, to);
      // Thông báo phải nêu đủ hai trạng thái để admin hiểu vì sao bị chặn
      assert.match(result.message, new RegExp(String(from)));
      assert.match(result.message, new RegExp(String(to)));
    });
  }
});

describe("transitionOrderStatus — trạng thái lạ", () => {
  const unknownValues: unknown[] = [
    "pending",
    "processing",
    "Success", // sai hoa/thường
    " success", // có khoảng trắng
    "",
    42,
    null,
    undefined,
    {},
    ["success"],
  ];

  test("từ trạng thái lạ bị chặn với unknown-status", () => {
    for (const from of unknownValues) {
      const result = transitionOrderStatus(from, "success");

      assert.equal(result.ok, false);

      if (result.ok) continue;

      assert.equal(result.code, "unknown-status");
    }
  });

  test("sang trạng thái lạ bị chặn với unknown-status", () => {
    for (const to of unknownValues) {
      const result = transitionOrderStatus("success", to);

      assert.equal(result.ok, false);

      if (result.ok) continue;

      assert.equal(result.code, "unknown-status");
    }
  });

  test("isOrderStatus chỉ chấp nhận đúng 4 trạng thái của máy trạng thái", () => {
    for (const status of ORDER_STATUSES) {
      assert.equal(isOrderStatus(status), true);
    }

    for (const value of unknownValues) {
      assert.equal(isOrderStatus(value), false);
    }
  });
});

describe("transitionOrderStatus — ma trận đầy đủ", () => {
  test("mọi cặp (from, to) khớp đúng bảng ORDER_STATUS_TRANSITIONS", () => {
    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_STATUSES) {
        const result = transitionOrderStatus(from, to);

        if (from === to) {
          assert.equal(result.ok, true);
          assert.equal(result.ok && result.changed, false);
          continue;
        }

        assert.equal(
          result.ok,
          allowed(from, to),
          `cặp ${from} → ${to} lệch với bảng chuyển trạng thái`,
        );
      }
    }
  });

  test("chỉ có đúng 2 cạnh chuyển trạng thái (success→refunded, failed→cancelled)", () => {
    const edges = ORDER_STATUSES.flatMap((from) =>
      ORDER_STATUS_TRANSITIONS[from].map((to) => `${from}->${to}`),
    ).sort();

    assert.deepEqual(edges, ["failed->cancelled", "success->refunded"]);
  });
});

describe("isTerminalOrderStatus", () => {
  test("cancelled và refunded là trạng thái cuối", () => {
    assert.equal(isTerminalOrderStatus("cancelled"), true);
    assert.equal(isTerminalOrderStatus("refunded"), true);
  });

  test("success và failed vẫn còn bước đi tiếp", () => {
    assert.equal(isTerminalOrderStatus("success"), false);
    assert.equal(isTerminalOrderStatus("failed"), false);
  });
});

describe("canTransitionOrderStatus", () => {
  test("khớp với kết quả transitionOrderStatus cho mọi cặp", () => {
    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_STATUSES) {
        assert.equal(
          canTransitionOrderStatus(from, to),
          transitionOrderStatus(from, to).ok,
        );
      }
    }
  });

  test("trả false cho trạng thái lạ thay vì throw", () => {
    assert.equal(canTransitionOrderStatus("paid", "refunded"), false);
    assert.equal(canTransitionOrderStatus("success", undefined), false);
  });
});

describe("Edge case — replay một chuỗi sự kiện", () => {
  test("hoàn tiền hai lần liên tiếp chỉ ghi nhận một lần", () => {
    const first = transitionOrderStatus("success", "refunded");
    assert.equal(first.ok && first.changed, true);

    const second = transitionOrderStatus("refunded", "refunded");
    assert.equal(second.ok, true);
    assert.equal(second.ok && second.changed, false);

    const third = transitionOrderStatus("refunded", "cancelled");
    assert.equal(third.ok, false);
  });

  test("không thể huỷ đơn đã hoàn tiền", () => {
    const result = transitionOrderStatus("refunded", "cancelled");

    assert.equal(result.ok, false);
    assert.equal(result.ok === false && result.code, "invalid-transition");
  });
});
