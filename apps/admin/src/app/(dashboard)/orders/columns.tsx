"use client";

import ConfirmDialog from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { orderApi } from "@/lib/api";
import { OrderType } from "@repo/types";
import { ColumnDef } from "@tanstack/react-table";
import { ArrowUpDown, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "react-toastify";

// export type Payment = {
//   id: string;
//   amount: number;
//   fullName: string;
//   userId: string;
//   email: string;
//   status: "pending" | "processing" | "success" | "failed";
// };

/**
 * Đổi trạng thái đơn theo state machine ở server (PATCH /orders/:id/status).
 * UI chỉ mời hành động hợp lệ với trạng thái hiện tại; server vẫn kiểm tra lại
 * và trả 409 nếu lệch.
 */
const OrderActions = ({ order }: { order: OrderType }) => {
  const router = useRouter();

  const [confirmStatus, setConfirmStatus] = useState<
    "cancelled" | "refunded" | null
  >(null);
  const [isPending, setIsPending] = useState(false);

  const handleConfirm = async () => {
    if (!confirmStatus || isPending) {
      return;
    }

    try {
      setIsPending(true);

      const res = await fetch(`${orderApi}/orders/${order._id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: confirmStatus }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);

        throw new Error(body?.message ?? "Failed to update order!");
      }

      toast.success(
        confirmStatus === "refunded"
          ? "Order refunded on Stripe"
          : "Order cancelled",
      );
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update order!",
      );
    } finally {
      setIsPending(false);
      setConfirmStatus(null);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0">
            <span className="sr-only">Open menu</span>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Actions</DropdownMenuLabel>
          <DropdownMenuItem
            onClick={() => navigator.clipboard.writeText(order._id)}
          >
            Copy order ID
          </DropdownMenuItem>
          <DropdownMenuItem>
            <Link href={`/orders/${order._id}`}>View details</Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem>
            <Link href={`/users/${order.userId}`}>View customer</Link>
          </DropdownMenuItem>
          {order.status === "failed" && (
            <DropdownMenuItem onSelect={() => setConfirmStatus("cancelled")}>
              Cancel order
            </DropdownMenuItem>
          )}
          {order.status === "success" && (
            <DropdownMenuItem onSelect={() => setConfirmStatus("refunded")}>
              Mark as refunded
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={confirmStatus !== null}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmStatus(null);
          }
        }}
        title={
          confirmStatus === "refunded"
            ? "Mark order as refunded?"
            : "Cancel this order?"
        }
        description={
          confirmStatus === "refunded"
            ? "The full payment is refunded on Stripe and stock is restored. This cannot be undone."
            : "The customer's unpaid order will be cancelled."
        }
        confirmLabel={
          confirmStatus === "refunded" ? "Mark refunded" : "Cancel order"
        }
        confirmVariant={
          confirmStatus === "refunded" ? "default" : "destructive"
        }
        isPending={isPending}
        onConfirm={handleConfirm}
      />
    </>
  );
};

export const columns: ColumnDef<OrderType>[] = [
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && "indeterminate")
        }
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        checked={row.getIsSelected()}
      />
    ),
  },
  {
    accessorKey: "_id",
    header: "ID",
  },
  {
    accessorKey: "email",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Email
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      );
    },
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = row.getValue("status");

      return (
        <div
          className={cn(
            `p-1 rounded-md w-max text-xs`,
            status === "success" && "bg-green-500/40",
            status === "failed" && "bg-red-500/40",
            status === "cancelled" && "bg-gray-500/40",
            status === "refunded" && "bg-blue-500/40",
          )}
        >
          {status as string}
        </div>
      );
    },
  },
  {
    accessorKey: "fulfillmentStatus",
    header: "Fulfillment",
    cell: ({ row }) => {
      // Đơn cũ chưa có field này được coi là đang chờ xử lý.
      const fulfillment =
        (row.getValue("fulfillmentStatus") as string) || "pending";

      return (
        <div
          className={cn(
            `p-1 rounded-md w-max text-xs`,
            fulfillment === "pending" && "bg-amber-500/40",
            fulfillment === "processing" && "bg-purple-500/40",
            fulfillment === "shipped" && "bg-sky-500/40",
            fulfillment === "delivered" && "bg-green-500/40",
            fulfillment === "cancelled" && "bg-gray-500/40",
          )}
        >
          {fulfillment}
        </div>
      );
    },
  },
  {
    accessorKey: "voucherCode",
    header: "Voucher",
    cell: ({ row }) =>
      row.original.voucherCode ? (
        <span className="rounded-md border border-border px-2 py-0.5 font-mono text-xs">
          {row.original.voucherCode}
        </span>
      ) : (
        <span className="text-muted-foreground">-</span>
      ),
  },
  {
    id: "discount",
    header: () => <div className="text-right">Discount</div>,
    cell: ({ row }) => {
      const discount = row.original.discountAmount ?? 0;

      return (
        <div className="text-right text-green-600">
          {discount > 0 ? `-$${(discount / 100).toFixed(2)}` : "-"}
        </div>
      );
    },
  },
  {
    accessorKey: "amount",
    header: () => <div className="text-right">Amount</div>,
    cell: ({ row }) => {
      const amount = parseFloat(row.getValue("amount"));
      const formatted = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(amount / 100);

      return <div className="text-right font-medium">{formatted}</div>;
    },
  },
  {
    id: "actions",
    cell: ({ row }) => {
      return <OrderActions order={row.original} />;
    },
  },
];
