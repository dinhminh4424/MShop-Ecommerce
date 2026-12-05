import { Skeleton } from "@/components/ui/skeleton";

/**
 * Các skeleton dùng cho `loading.tsx` của route segments.
 * Next render fallback này ngay khi chuyển trang, trước khi Server Component
 * fetch xong dữ liệu — layout (sidebar + navbar) vẫn giữ nguyên.
 */

const TitleBarSkeleton = () => (
  <div className="mb-8 px-4 py-2 bg-secondary rounded-md">
    <Skeleton className="h-5 w-40" />
  </div>
);

const TableRowSkeleton = ({ columns }: { columns: number }) => (
  <div className="flex items-center gap-4 px-4 py-4">
    <Skeleton className="h-4 w-4 shrink-0 rounded-sm" />
    {Array.from({ length: columns }).map((_, index) => (
      <Skeleton key={index} className="h-4 flex-1" />
    ))}
    <Skeleton className="h-8 w-16 shrink-0" />
  </div>
);

export const TableLoading = ({ rows = 8 }: { rows?: number }) => (
  <div>
    <TitleBarSkeleton />
    <div className="rounded-md border">
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
        <Skeleton className="h-9 w-full max-w-xs" />
        <Skeleton className="h-9 w-24" />
      </div>
      <div className="flex items-center gap-4 border-b px-4 py-3">
        <Skeleton className="h-4 w-4 shrink-0 rounded-sm" />
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-4 flex-1" />
        ))}
        <Skeleton className="h-4 w-16 shrink-0" />
      </div>
      <div className="divide-y">
        {Array.from({ length: rows }).map((_, index) => (
          <TableRowSkeleton key={index} columns={5} />
        ))}
      </div>
      <div className="flex items-center justify-between border-t px-4 py-3">
        <Skeleton className="h-4 w-40" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-8 w-24" />
        </div>
      </div>
    </div>
  </div>
);

export const DashboardLoading = () => (
  <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-4 gap-4">
    <div className="bg-primary-foreground p-4 rounded-lg lg:col-span-2 xl:col-span-1 2xl:col-span-2">
      <Skeleton className="h-[300px] w-full" />
    </div>
    <div className="bg-primary-foreground p-4 rounded-lg">
      <Skeleton className="h-[300px] w-full" />
    </div>
    <div className="bg-primary-foreground p-4 rounded-lg">
      <Skeleton className="h-[300px] w-full" />
    </div>
    <div className="bg-primary-foreground p-4 rounded-lg">
      <Skeleton className="h-[300px] w-full" />
    </div>
    <div className="bg-primary-foreground p-4 rounded-lg lg:col-span-2 xl:col-span-1 2xl:col-span-2">
      <Skeleton className="h-[300px] w-full" />
    </div>
    <div className="bg-primary-foreground p-4 rounded-lg">
      <Skeleton className="h-[300px] w-full" />
    </div>
  </div>
);

export const DetailLoading = () => (
  <div className="flex flex-col xl:flex-row gap-6">
    <div className="w-full xl:w-1/3 space-y-6">
      <div className="bg-primary-foreground p-4 rounded-lg space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-52" />
      </div>
      <div className="bg-primary-foreground p-4 rounded-lg space-y-4">
        <Skeleton className="h-6 w-44" />
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex items-center gap-3">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 flex-1" />
          </div>
        ))}
      </div>
    </div>
    <div className="w-full xl:w-2/3 space-y-6">
      <div className="bg-primary-foreground p-4 rounded-lg space-y-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-[260px] w-full" />
      </div>
    </div>
  </div>
);

export const ChatLoading = () => (
  <div className="flex h-[calc(100vh-180px)] min-h-[480px] gap-4">
    <div className="hidden w-72 shrink-0 space-y-4 rounded-md border p-3 md:block">
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
    <div className="flex flex-1 flex-col rounded-md border">
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <Skeleton className="h-9 w-9 rounded-full" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="flex-1 space-y-4 p-4">
        <Skeleton className="h-14 w-3/5 rounded-lg" />
        <Skeleton className="ml-auto h-14 w-1/2 rounded-lg" />
        <Skeleton className="h-14 w-2/3 rounded-lg" />
        <Skeleton className="ml-auto h-10 w-1/3 rounded-lg" />
      </div>
      <div className="border-t p-4">
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  </div>
);
