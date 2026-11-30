"use client";

import { DataTablePagination } from "@/components/TablePagination";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "react-toastify";

export type BulkDeleteConfig = {
  // Base URL đi qua proxy, ví dụ `${productApi}/products`
  endpoint: string;
  // Danh từ số ít: "product" | "category"
  entity: string;
};

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  emptyMessage?: string;
  bulkDelete?: BulkDeleteConfig;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  emptyMessage = "No results.",
  bulkDelete,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [rowSelection, setRowSelection] = useState({});
  const [isDeleting, setIsDeleting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    ids: Array<number | string>;
    title: string;
    description: string;
  } | null>(null);

  const router = useRouter();

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    state: {
      sorting,
      rowSelection,
    },
  });

  const selectedRows = table.getSelectedRowModel().rows;
  const selectedCount = selectedRows.length;

  const pluralize = (count: number) =>
    count === 1 ? bulkDelete?.entity : `${bulkDelete?.entity}s`;

  const deleteMany = async (ids: Array<number | string>) => {
    if (!bulkDelete || ids.length === 0) {
      return;
    }

    setIsDeleting(true);

    let deleted = 0;
    const errors: string[] = [];

    try {
      for (const id of ids) {
        const res = await fetch(`${bulkDelete.endpoint}/${id}`, {
          method: "DELETE",
        });

        if (res.ok) {
          deleted += 1;
          continue;
        }

        const body = await res.json().catch(() => null);

        errors.push(
          body?.message ?? `Failed to delete ${bulkDelete.entity} #${id}`,
        );
      }

      if (deleted > 0) {
        toast.success(`Deleted ${deleted} ${pluralize(deleted)} 🎉`);
        table.resetRowSelection();
        router.refresh();
      }

      if (errors.length > 0) {
        toast.error(
          `${errors[0]}${errors.length > 1 ? ` (+${errors.length - 1} more)` : ""}`,
        );
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed!");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteSelected = () => {
    if (selectedCount === 0 || isDeleting) {
      return;
    }

    const ids = selectedRows
      .map((row) => (row.original as { id?: number | string }).id)
      .filter((id): id is number | string => id !== undefined);

    setPendingDelete({
      ids,
      title: `Delete ${ids.length} ${pluralize(ids.length)}?`,
      description:
        "Selected rows will be permanently removed. This action cannot be undone.",
    });
  };

  const handleDeleteAll = () => {
    if (isDeleting) {
      return;
    }

    const ids = data
      .map((row) => (row as { id?: number | string }).id)
      .filter((id): id is number | string => id !== undefined);

    if (ids.length === 0) {
      return;
    }

    setPendingDelete({
      ids,
      title: `Delete ALL ${ids.length} ${pluralize(ids.length)}?`,
      description:
        "Every row in this table will be permanently removed. This action cannot be undone.",
    });
  };

  const confirmDelete = async () => {
    if (!pendingDelete) {
      return;
    }

    await deleteMany(pendingDelete.ids);
    setPendingDelete(null);
  };

  return (
    <div className="rounded-md border">
      {bulkDelete && selectedCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <span className="text-sm text-muted-foreground">
            {selectedCount} of {data.length} {pluralize(data.length)} selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={handleDeleteSelected}
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              {isDeleting
                ? "Deleting..."
                : `Delete ${selectedCount} ${pluralize(selectedCount)}`}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={data.length === 0 || isDeleting}
              onClick={handleDeleteAll}
              className="text-destructive hover:text-destructive"
            >
              Delete all ({data.length})
            </Button>
          </div>
        </div>
      )}
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                return (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows?.length ? (
            table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                data-state={row.getIsSelected() && "selected"}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={columns.length} className="h-24 text-center">
                {emptyMessage}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <DataTablePagination table={table} />
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setPendingDelete(null);
          }
        }}
        title={pendingDelete?.title ?? ""}
        description={pendingDelete?.description}
        confirmLabel="Delete"
        pendingLabel="Deleting..."
        isPending={isDeleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
