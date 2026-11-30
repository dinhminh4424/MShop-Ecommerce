"use client";

import { productApi } from "@/lib/api";

import { Lock, Loader2, Unlock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "react-toastify";
import { Button } from "./ui/button";

type ReviewStatusToggleProps = {
  productId: number;
  reviewsClosed: boolean;
};

const ReviewStatusToggle = ({
  productId,
  reviewsClosed,
}: ReviewStatusToggleProps) => {
  const router = useRouter();
  
  const [isPending, setIsPending] = useState(false);

  const toggle = async () => {
    if (isPending) {
      return;
    }

    try {
      setIsPending(true);

      const res = await fetch(
        `${productApi}/products/${productId}/reviews-status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ reviewsClosed: !reviewsClosed }),
        },
      );

      const body = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(body?.message ?? "Failed to update reviews status!");
      }

      toast.success(body?.message ?? "Reviews status updated 🎉");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to update reviews status!",
      );
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Button variant="outline" disabled={isPending} onClick={toggle}>
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : reviewsClosed ? (
        <Unlock className="h-4 w-4" />
      ) : (
        <Lock className="h-4 w-4" />
      )}
      {reviewsClosed ? "Open reviews" : "Close reviews"}
    </Button>
  );
};

export default ReviewStatusToggle;
