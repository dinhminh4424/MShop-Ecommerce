"use client";

import ConfirmDialog from "@/components/ConfirmDialog";
import { EditVoucherSheet } from "@/components/EditVoucher";
import { Badge } from "@/components/ui/badge";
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
import { orderApi } from "@/lib/api";
import { VoucherInputType, VoucherType } from "@repo/types";
import { ColumnDef } from "@tanstack/react-table";
import {
  ArrowUpDown,
  CirclePause,
  CirclePlay,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "react-toastify";

// DataTable chọn/xoá hàng theo trường `id`, còn voucher dùng `_id`
export type VoucherRowType = VoucherType & { id: string };

const formatDate = (value?: string | null) => {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString("en-US");
};

const formatDiscount = (voucher: VoucherType) => {
  if (voucher.discountType === "percent") {
    const cap =
      voucher.maxDiscountAmount > 0
        ? ` (max $${voucher.maxDiscountAmount.toFixed(2)})`
        : "";

    return `${voucher.discountValue}%${cap}`;
  }

  return `$${voucher.discountValue.toFixed(2)}`;
};

// PUT yêu cầu đủ trường, nên dựng payload từ voucher hiện tại
const toVoucherInput = (
  voucher: VoucherType,
  overrides: Partial<VoucherInputType> = {},
): VoucherInputType => ({
  code: voucher.code,
  description: voucher.description,
  discountType: voucher.discountType,
  discountValue: voucher.discountValue,
  maxDiscountAmount: voucher.maxDiscountAmount,
  minOrderAmount: voucher.minOrderAmount,
  maxUses: voucher.maxUses,
  startsAt: voucher.startsAt,
  expiresAt: voucher.expiresAt,
  active: voucher.active,
  ...overrides,
});

const VoucherActions = ({ voucher }: { voucher: VoucherType }) => {
  const router = useRouter();

  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isToggling, setIsToggling] = useState(false);

  const handleToggleActive = async () => {
    if (isToggling) {
      return;
    }

    try {
      setIsToggling(true);

      const res = await fetch(`${orderApi}/vouchers/${voucher._id}`, {
        method: "PUT",
        body: JSON.stringify(
          toVoucherInput(voucher, { active: !voucher.active }),
        ),
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);

        throw new Error(body?.message ?? "Failed to update voucher!");
      }

      toast.success(voucher.active ? "Voucher paused" : "Voucher activated");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update voucher!",
      );
    } finally {
      setIsToggling(false);
    }
  };

  const handleDelete = async () => {
    if (isDeleting) {
      return;
    }

    try {
      setIsDeleting(true);

      const res = await fetch(`${orderApi}/vouchers/${voucher._id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);

        throw new Error(body?.message ?? "Failed to delete voucher!");
      }

      toast.success("Voucher deleted 🎉");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete voucher!",
      );
    } finally {
      setIsDeleting(false);
      setConfirmOpen(false);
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
          <DropdownMenuItem onSelect={() => setEditOpen(true)}>
            Edit Voucher
          </DropdownMenuItem>
          <DropdownMenuItem disabled={isToggling} onSelect={handleToggleActive}>
            {voucher.active ? (
              <CirclePause className="h-4 w-4" />
            ) : (
              <CirclePlay className="h-4 w-4" />
            )}
            {voucher.active ? "Pause Voucher" : "Activate Voucher"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            disabled={isDeleting}
            onSelect={(event) => {
              event.preventDefault();
              setConfirmOpen(true);
            }}
          >
            <Trash2 className="h-4 w-4" />
            {isDeleting ? "Deleting..." : "Delete Voucher"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <EditVoucherSheet
        voucher={voucher}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Delete "${voucher.code}"?`}
        description="Orders that already used this code keep their discount, but the code can no longer be redeemed."
        confirmLabel="Delete"
        pendingLabel="Deleting..."
        isPending={isDeleting}
        onConfirm={handleDelete}
      />
    </>
  );
};

export const columns: ColumnDef<VoucherRowType>[] = [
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
    accessorKey: "code",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Code
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      );
    },
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <span className="font-mono text-sm font-medium">
          {row.original.code}
        </span>
        {row.original.description && (
          <span className="max-w-[220px] truncate text-xs text-muted-foreground">
            {row.original.description}
          </span>
        )}
      </div>
    ),
  },
  {
    accessorKey: "discountValue",
    header: "Discount",
    cell: ({ row }) => (
      <span className="font-medium">{formatDiscount(row.original)}</span>
    ),
  },
  {
    id: "conditions",
    header: "Conditions",
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
        <span>
          Min order:{" "}
          {row.original.minOrderAmount > 0
            ? `$${row.original.minOrderAmount.toFixed(2)}`
            : "none"}
        </span>
        <span>
          Uses: {row.original.usedCount}/
          {row.original.maxUses > 0 ? row.original.maxUses : "∞"}
        </span>
      </div>
    ),
  },
  {
    id: "validity",
    header: "Validity",
    cell: ({ row }) => {
      const { startsAt, expiresAt } = row.original;

      return (
        <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
          <span>From {formatDate(startsAt)}</span>
          <span>To {formatDate(expiresAt)}</span>
        </div>
      );
    },
  },
  {
    accessorKey: "active",
    header: "Status",
    cell: ({ row }) =>
      row.original.active ? (
        <Badge className="bg-green-100 text-green-700">Active</Badge>
      ) : (
        <Badge variant="secondary">Paused</Badge>
      ),
  },
  {
    id: "actions",
    cell: ({ row }) => <VoucherActions voucher={row.original} />,
  },
];
