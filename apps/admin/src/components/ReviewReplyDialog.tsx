"use client";

import { productApi } from "@/lib/api";

import { AdminReviewType, MAX_REVIEW_LENGTH } from "@repo/types";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "react-toastify";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Textarea } from "./ui/textarea";

type ReviewReplyDialogProps = {
  review: AdminReviewType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const ReviewReplyDialog = ({
  review,
  open,
  onOpenChange,
}: ReviewReplyDialogProps) => {
  const router = useRouter();
  
  const [reply, setReply] = useState(review.adminReply ?? "");
  const [isSaving, setIsSaving] = useState(false);

  const saveReply = async (value: string | null) => {
    if (isSaving) {
      return;
    }

    try {
      setIsSaving(true);

      const res = await fetch(
        `${productApi}/reviews/${review.id}/reply`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ reply: value }),
        },
      );

      const body = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(body?.message ?? "Failed to save reply!");
      }

      toast.success(body?.message ?? "Reply saved 🎉");
      onOpenChange(false);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save reply!",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (isSaving) {
          return;
        }

        if (nextOpen) {
          setReply(review.adminReply ?? "");
        }

        onOpenChange(nextOpen);
      }}
    >
      <DialogContent showCloseButton={!isSaving}>
        <DialogHeader>
          <DialogTitle>Reply to review</DialogTitle>
          <DialogDescription>
            {`${review.userName} rated ${review.rating}/5 — "${review.comment}"`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Textarea
            value={reply}
            onChange={(event) => setReply(event.target.value)}
            rows={5}
            maxLength={MAX_REVIEW_LENGTH}
            placeholder="Write an official response to this review..."
          />
          <p className="text-right text-xs text-muted-foreground">
            {reply.length}/{MAX_REVIEW_LENGTH}
          </p>
        </div>

        <DialogFooter>
          {review.adminReply && (
            <Button
              variant="outline"
              disabled={isSaving}
              onClick={() => saveReply(null)}
              className="text-destructive hover:text-destructive"
            >
              Remove reply
            </Button>
          )}
          <Button
            variant="outline"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            disabled={isSaving || reply.trim().length === 0}
            onClick={() => saveReply(reply.trim())}
          >
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSaving ? "Saving..." : "Save reply"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ReviewReplyDialog;
