"use client";

import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import { useLinkStatus } from "next/link";

/**
 * Spinner đặt bên trong `<Link>`; Next bật `pending` ngay khi click
 * và tắt khi route đích render xong — phản hồi tức thì cho người dùng.
 */
const LinkPending = ({ className }: { className?: string }) => {
  const { pending } = useLinkStatus();

  if (!pending) return null;

  return (
    <Loader2
      aria-hidden
      className={cn("h-4 w-4 shrink-0 animate-spin opacity-60", className)}
    />
  );
};

export default LinkPending;
