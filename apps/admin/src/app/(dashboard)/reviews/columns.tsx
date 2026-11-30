"use client";

import { productApi } from "@/lib/api";

import ConfirmDialog from "@/components/ConfirmDialog";
import ReviewReplyDialog from "@/components/ReviewReplyDialog";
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
import { AdminReviewType } from "@repo/types";
import { ColumnDef } from "@tanstack/react-table";
import {
  ArrowUpDown,
  Eye,
  EyeOff,
  MessageSquare,
  MoreHorizontal,
  Star,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "react-toastify";

const formatDate = (value: unknown) => {
  if (!value) {
    return "-";
  }

  const date = new Date(value as string);

  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleString("en-US");
};

const StarsDisplay = ({ value }: { value: number }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((star) => (
      <Star
        key={star}
        className={`h-3.5 w-3.5 ${
          star <= value
            ? "fill-yellow-400 text-yellow-400"
            : "text-muted-foreground/40"
        }`}
      />
    ))}
  </div>
);

const ReviewActions = ({ review }: { review: AdminReviewType }) => {
  const router = useRouter();
  
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isToggling, setIsToggling] = useState(false);

  const handleToggleVisibility = async () => {
    if (isToggling) {
      return;
    }

    try {
      setIsToggling(true);

      const res = await fetch(
        `${productApi}/reviews/${review.id}/visibility`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ isHidden: !review.isHidden }),
        },
      );

      const body = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(body?.message ?? "Failed to update review visibility!");
      }

      toast.success(body?.message ?? "Review visibility updated 🎉");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to update review visibility!",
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

      const res = await fetch(
        `${productApi}/reviews/${review.id}`,
        {
          method: "DELETE",
        },
      );

      if (!res.ok) {
        const body = await res.json().catch(() => null);

        throw new Error(body?.message ?? "Failed to delete review!");
      }

      toast.success("Review deleted success 🎉");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete review!",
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
          <DropdownMenuItem onSelect={() => setReplyOpen(true)}>
            <MessageSquare className="h-4 w-4" />
            {review.adminReply ? "Edit reply" : "Reply"}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={isToggling}
            onSelect={(event) => {
              event.preventDefault();
              handleToggleVisibility();
            }}
          >
            {review.isHidden ? (
              <Eye className="h-4 w-4" />
            ) : (
              <EyeOff className="h-4 w-4" />
            )}
            {isToggling
              ? "Updating..."
              : review.isHidden
                ? "Show review"
                : "Hide review"}
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={`/products/${review.productId}`}>View Product</Link>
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
            {isDeleting ? "Deleting..." : "Delete Review"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ReviewReplyDialog
        review={review}
        open={replyOpen}
        onOpenChange={setReplyOpen}
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Delete review by "${review.userName}"?`}
        description="This review will be permanently removed. This action cannot be undone."
        confirmLabel="Delete"
        pendingLabel="Deleting..."
        isPending={isDeleting}
        onConfirm={handleDelete}
      />
    </>
  );
};

export const columns: ColumnDef<AdminReviewType>[] = [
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
    accessorKey: "productName",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Product
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      );
    },
    cell: ({ row }) => (
      <div className="flex flex-col">
        <Link
          href={`/products/${row.original.productId}`}
          className="font-medium hover:underline"
        >
          {row.original.productName}
        </Link>
        {row.original.productReviewsClosed && (
          <span className="text-xs text-muted-foreground">Reviews closed</span>
        )}
      </div>
    ),
  },
  {
    accessorKey: "userName",
    header: "User",
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="font-medium">{row.original.userName}</span>
        <span className="max-w-[180px] truncate text-xs text-muted-foreground">
          {row.original.userId}
        </span>
      </div>
    ),
  },
  {
    accessorKey: "rating",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Rating
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      );
    },
    cell: ({ row }) => (
      <div className="flex items-center gap-2">
        <StarsDisplay value={row.original.rating} />
        <span className="text-xs text-muted-foreground">
          {row.original.rating}/5
        </span>
      </div>
    ),
  },
  {
    accessorKey: "comment",
    header: "Comment",
    cell: ({ row }) => (
      <div className="max-w-md space-y-1">
        <p className="whitespace-pre-line line-clamp-2 text-sm">
          {row.original.comment}
        </p>
        {row.original.adminReply && (
          <p className="line-clamp-1 text-xs text-muted-foreground">
            <span className="font-medium">Reply:</span>{" "}
            {row.original.adminReply}
          </p>
        )}
      </div>
    ),
  },
  {
    id: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge variant={row.original.isHidden ? "destructive" : "secondary"}>
        {row.original.isHidden ? "Hidden" : "Visible"}
      </Badge>
    ),
  },
  {
    id: "createdAt",
    accessorFn: (review) => review.createdAt,
    header: "Created",
    cell: ({ row }) => (
      <span className="text-muted-foreground">
        {formatDate(row.original.createdAt)}
      </span>
    ),
  },
  {
    id: "actions",
    cell: ({ row }) => <ReviewActions review={row.original} />,
  },
];
