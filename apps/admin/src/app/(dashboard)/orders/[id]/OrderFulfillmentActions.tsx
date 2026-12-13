"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { orderApi } from "@/lib/api";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "react-toastify";

type FulfillmentStatus =
  "pending" | "processing" | "shipped" | "delivered" | "cancelled";

/** Bước kế tiếp của từng trạng thái; trạng thái cuối không có trong bảng. */
const NEXT_STEP: Record<
  string,
  { status: FulfillmentStatus; label: string; needsShipping?: boolean }
> = {
  pending: { status: "processing", label: "Start processing" },
  processing: {
    status: "shipped",
    label: "Mark as shipped",
    needsShipping: true,
  },
  shipped: { status: "delivered", label: "Mark as delivered" },
};

const updateFulfillment = async (
  orderId: string,
  payload: {
    status: FulfillmentStatus;
    carrier?: string;
    trackingNumber?: string;
  },
) => {
  const res = await fetch(`${orderApi}/orders/${orderId}/fulfillment`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => null)) as {
    message?: string;
  } | null;

  if (!res.ok) {
    throw new Error(body?.message ?? "Failed to update fulfillment");
  }
};

type Props = {
  orderId: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  trackingNumber: string;
  carrier: string;
};

/**
 * Nút chuyển bước giao hàng. Server vẫn kiểm tra state machine nên UI chỉ cần
 * mời hành động hợp lệ; đơn đã giao/đã huỷ thì chỉ hiển thị "No further step".
 */
export default function OrderFulfillmentActions({
  orderId,
  paymentStatus,
  fulfillmentStatus,
  trackingNumber: initialTracking,
  carrier: initialCarrier,
}: Props) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [carrier, setCarrier] = useState(initialCarrier);
  const [trackingNumber, setTrackingNumber] = useState(initialTracking);

  const nextStep = NEXT_STEP[fulfillmentStatus];
  const canCancel =
    fulfillmentStatus === "pending" || fulfillmentStatus === "processing";

  if (paymentStatus !== "success") {
    return (
      <p className="text-sm text-muted-foreground">
        Only paid orders can be fulfilled.
      </p>
    );
  }

  const run = async (payload: {
    status: FulfillmentStatus;
    carrier?: string;
    trackingNumber?: string;
  }) => {
    setIsPending(true);

    try {
      await updateFulfillment(orderId, payload);
      toast.success("Fulfillment updated");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update fulfillment",
      );
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {nextStep?.needsShipping ? (
        <div className="grid gap-2">
          <Input
            placeholder="Carrier (e.g. GHN Express)"
            value={carrier}
            onChange={(event) => setCarrier(event.target.value)}
          />
          <Input
            placeholder="Tracking number"
            value={trackingNumber}
            onChange={(event) => setTrackingNumber(event.target.value)}
          />
        </div>
      ) : null}

      {nextStep ? (
        <Button
          disabled={isPending}
          onClick={() =>
            run({
              status: nextStep.status,
              ...(nextStep.needsShipping ? { carrier, trackingNumber } : {}),
            })
          }
        >
          {nextStep.label}
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">
          No further fulfillment step.
        </p>
      )}

      {canCancel ? (
        <Button
          variant="outline"
          disabled={isPending}
          onClick={() => run({ status: "cancelled" })}
        >
          Cancel fulfillment
        </Button>
      ) : null}
    </div>
  );
}
