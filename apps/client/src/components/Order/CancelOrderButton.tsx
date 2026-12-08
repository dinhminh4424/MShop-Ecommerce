"use client";

import { orderApi } from "@/lib/api";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "react-toastify";

/**
 * Nút huỷ đơn chưa thanh toán. Đơn đã trả tiền bị server chặn (409) kèm hướng
 * dẫn hoàn tiền, nên chỉ hiện nút cho đơn thất bại.
 */
const CancelOrderButton = ({ orderId }: { orderId: string }) => {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  const handleCancel = async () => {
    if (isPending) {
      return;
    }

    try {
      setIsPending(true);

      const res = await fetch(`${orderApi}/orders/${orderId}/cancel`, {
        method: "POST",
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);

        throw new Error(body?.message ?? "Không thể huỷ đơn hàng!");
      }

      toast.success("Đã huỷ đơn hàng");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Không thể huỷ đơn hàng!",
      );
    } finally {
      setIsPending(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCancel}
      disabled={isPending}
      className="text-xs font-medium text-red-600 underline underline-offset-4 transition-all duration-300 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {isPending ? "Cancelling..." : "Cancel order"}
    </button>
  );
};

export default CancelOrderButton;
