"use client";

import { MAX_REVIEW_LENGTH, ProductReviewsType, ReviewType } from "@repo/types";
import { productApi } from "@/lib/api";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Lock,
  Star,
  Store,
  Unlock,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { toast } from "react-toastify";

const formatDate = (value: unknown) => {
  if (!value) {
    return "-";
  }

  const date = new Date(value as string);

  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString("vi-VN");
};

const StarsDisplay = ({
  value,
  className = "",
}: {
  value: number;
  className?: string;
}) => (
  <div className={`flex items-center gap-0.5 ${className}`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Star
        key={star}
        className={`w-4 h-4 ${
          star <= value ? "fill-yellow-400 text-yellow-400" : "text-gray-300"
        }`}
      />
    ))}
  </div>
);

const ReviewItem = ({
  review,
  isOwn,
  canEdit,
  onEdit,
  onDelete,
  isDeleting,
  isAdmin,
  onToggleHidden,
  isTogglingHidden,
  onReply,
}: {
  review: ReviewType;
  isOwn: boolean;
  canEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
  isDeleting: boolean;
  isAdmin: boolean;
  onToggleHidden: () => void;
  isTogglingHidden: boolean;
  onReply: () => void;
}) => (
  <div className="flex flex-col gap-2 border-b border-gray-100 pb-4 last:border-none last:pb-0">
    <div className="flex items-start justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-gray-100 text-gray-700 flex items-center justify-center text-sm font-semibold uppercase shrink-0">
          {review.userName?.charAt(0) || "?"}
        </div>
        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">{review.userName}</span>
            {isOwn && (
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-gray-600">
                Your review
              </span>
            )}
            {review.isHidden && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-700">
                Hidden by shop
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <StarsDisplay value={review.rating} />
            <span className="text-xs text-gray-400">
              {formatDate(review.createdAt)}
            </span>
          </div>
        </div>
      </div>
      {(isOwn || isAdmin) && (
        <div className="flex flex-wrap items-center justify-end gap-3 text-xs shrink-0">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={onReply}
                className="text-gray-500 underline underline-offset-2 hover:text-black cursor-pointer"
              >
                {review.adminReply ? "Edit reply" : "Reply"}
              </button>
              <button
                type="button"
                onClick={onToggleHidden}
                disabled={isTogglingHidden}
                className="text-gray-500 underline underline-offset-2 hover:text-black disabled:opacity-50 cursor-pointer flex items-center gap-1"
              >
                {isTogglingHidden && (
                  <Loader2 className="w-3 h-3 animate-spin" />
                )}
                {review.isHidden ? "Show" : "Hide"}
              </button>
            </>
          )}
          {isOwn && (
            <>
              {canEdit && (
                <button
                  type="button"
                  onClick={onEdit}
                  disabled={isDeleting}
                  className="text-gray-500 underline underline-offset-2 hover:text-black disabled:opacity-50 cursor-pointer"
                >
                  Edit
                </button>
              )}
              <button
                type="button"
                onClick={onDelete}
                disabled={isDeleting}
                className="text-red-500 underline underline-offset-2 hover:text-red-600 disabled:opacity-50 cursor-pointer flex items-center gap-1"
              >
                {isDeleting && <Loader2 className="w-3 h-3 animate-spin" />}
                Delete
              </button>
            </>
          )}
        </div>
      )}
    </div>
    <p className="text-sm text-gray-600 whitespace-pre-line">
      {review.comment}
    </p>

    {isOwn && review.isHidden && (
      <p className="text-xs text-amber-600">
        This review is hidden from other shoppers. Edit and resubmit it to make
        it visible again.
      </p>
    )}

    {review.adminReply && (
      <div className="ml-12 rounded-md border border-gray-100 bg-gray-50 px-3 py-2">
        <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
          <Store className="w-3.5 h-3.5" />
          <span className="font-medium text-gray-700">
            Response from M. Store
          </span>
          {review.adminRepliedAt && (
            <span>· {formatDate(review.adminRepliedAt)}</span>
          )}
        </div>
        <p className="text-sm text-gray-600 whitespace-pre-line">
          {review.adminReply}
        </p>
      </div>
    )}
  </div>
);

const ProductReviews = ({
  productId,
  initialData,
  currentUserId,
  reviewsClosed,
  isAdmin,
}: {
  productId: number;
  initialData: ProductReviewsType;
  currentUserId: string | null;
  reviewsClosed: boolean;
  isAdmin: boolean;
}) => {
  const router = useRouter();

  const { reviews, summary } = initialData;
  const ownReview =
    reviews.find((review) => review.userId === currentUserId) ?? null;

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isReviewsOpen, setIsReviewsOpen] = useState(true);

  // Admin có thể đóng/mở, ẩn/hiện và trả lời ngay trên trang sản phẩm
  const [isReviewsClosed, setIsReviewsClosed] = useState(reviewsClosed);
  const [isTogglingClosed, setIsTogglingClosed] = useState(false);
  const [togglingReviewId, setTogglingReviewId] = useState<number | null>(null);
  const [replyingId, setReplyingId] = useState<number | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [isSavingReply, setIsSavingReply] = useState(false);

  const showForm =
    Boolean(currentUserId) && !isReviewsClosed && (!ownReview || isEditing);
  const canSubmit = rating >= 1 && comment.trim().length > 0;

  const resetForm = () => {
    setRating(0);
    setComment("");
    setIsEditing(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canSubmit || isSubmitting) {
      return;
    }

    try {
      setIsSubmitting(true);

      const isUpdate = Boolean(isEditing && ownReview);

      const res = await fetch(
        isUpdate
          ? `${productApi}/reviews/${ownReview?.id}`
          : `${productApi}/reviews`,
        {
          method: isUpdate ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            isUpdate
              ? { rating, comment: comment.trim() }
              : { productId, rating, comment: comment.trim() },
          ),
        },
      );

      const body = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(body?.message ?? "Failed to submit review!");
      }

      toast.success(
        isUpdate
          ? "Review updated successfully 🎉"
          : "Thanks for your review 🎉",
      );
      resetForm();
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to submit review!",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = () => {
    if (!ownReview) {
      return;
    }

    setRating(ownReview.rating);
    setComment(ownReview.comment);
    setIsEditing(true);
  };

  const handleDelete = async () => {
    if (!ownReview || isDeleting) {
      return;
    }

    try {
      setIsDeleting(true);

      const res = await fetch(`${productApi}/reviews/${ownReview.id}`, {
        method: "DELETE",
      });

      const body = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(body?.message ?? "Failed to delete review!");
      }

      toast.success("Review deleted successfully 🎉");
      resetForm();
      setConfirmDelete(false);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete review!",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleClosed = async () => {
    if (isTogglingClosed) {
      return;
    }

    try {
      setIsTogglingClosed(true);

      const res = await fetch(
        `${productApi}/products/${productId}/reviews-status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ reviewsClosed: !isReviewsClosed }),
        },
      );

      const body = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(body?.message ?? "Failed to update reviews status!");
      }

      setIsReviewsClosed((prev) => !prev);
      toast.success(body?.message ?? "Reviews status updated 🎉");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to update reviews status!",
      );
    } finally {
      setIsTogglingClosed(false);
    }
  };

  const handleToggleVisibility = async (review: ReviewType) => {
    if (togglingReviewId !== null) {
      return;
    }

    try {
      setTogglingReviewId(review.id);

      const res = await fetch(`${productApi}/reviews/${review.id}/visibility`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ isHidden: !review.isHidden }),
      });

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
      setTogglingReviewId(null);
    }
  };

  const startReply = (review: ReviewType) => {
    setReplyingId(review.id);
    setReplyDraft(review.adminReply ?? "");
  };

  const cancelReply = () => {
    setReplyingId(null);
    setReplyDraft("");
  };

  const handleSaveReply = async (reviewId: number, reply: string | null) => {
    if (isSavingReply) {
      return;
    }

    const trimmed = reply?.trim() ?? "";

    if (reply !== null && !trimmed) {
      toast.error("Reply is required!");
      return;
    }

    if (trimmed.length > MAX_REVIEW_LENGTH) {
      toast.error(`Reply must be at most ${MAX_REVIEW_LENGTH} characters!`);
      return;
    }

    try {
      setIsSavingReply(true);

      const res = await fetch(`${productApi}/reviews/${reviewId}/reply`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ reply: reply === null ? null : trimmed }),
      });

      const body = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(body?.message ?? "Failed to save reply!");
      }

      toast.success(body?.message ?? "Reply saved 🎉");
      cancelReply();
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save reply!",
      );
    } finally {
      setIsSavingReply(false);
    }
  };

  return (
    <section className="flex flex-col gap-6 border-t border-gray-200 pt-8 mt-4">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-medium">Customer Reviews</h2>
            {isAdmin && (
              <span className="rounded-full ring-1 ring-gray-300 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-gray-500">
                Admin
              </span>
            )}
            {isReviewsClosed && (
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-gray-600">
                Closed
              </span>
            )}
          </div>
          {summary.totalReviews > 0 ? (
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <StarsDisplay value={Math.round(summary.averageRating)} />
              <span className="font-medium text-gray-800">
                {summary.averageRating.toFixed(1)}
              </span>
              <span>
                ({summary.totalReviews}{" "}
                {summary.totalReviews === 1 ? "review" : "reviews"})
              </span>
            </div>
          ) : (
            <p className="text-sm text-gray-500">
              No reviews yet. Be the first to share your thoughts!
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={handleToggleClosed}
              disabled={isTogglingClosed}
              className="flex items-center gap-2 rounded-md ring-1 ring-gray-300 px-3 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
            >
              {isTogglingClosed ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isReviewsClosed ? (
                <Unlock className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              {isReviewsClosed ? "Open reviews" : "Close reviews"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsReviewsOpen((prev) => !prev)}
            aria-expanded={isReviewsOpen}
            aria-controls="product-reviews-content"
            className="flex items-center gap-2 rounded-md ring-1 ring-gray-300 px-3 py-2 text-sm font-medium hover:bg-gray-50 cursor-pointer"
          >
            {isReviewsOpen ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
            {isReviewsOpen ? "Hide reviews" : "Show reviews"}
            {!isReviewsOpen && summary.totalReviews > 0 && (
              <span className="text-xs text-gray-400">
                ({summary.totalReviews})
              </span>
            )}
          </button>
        </div>
      </div>

      {isReviewsOpen && (
        <div id="product-reviews-content" className="flex flex-col gap-6">
          {/* REVIEW LIST */}
          {reviews.length > 0 && (
            <div className="flex flex-col gap-4">
              {reviews.map((review) => (
                <div key={review.id} className="flex flex-col gap-2">
                  <ReviewItem
                    review={review}
                    isOwn={
                      Boolean(currentUserId) && review.userId === currentUserId
                    }
                    canEdit={!isReviewsClosed}
                    onEdit={handleEdit}
                    onDelete={() => setConfirmDelete(true)}
                    isDeleting={isDeleting}
                    isAdmin={isAdmin}
                    onToggleHidden={() => handleToggleVisibility(review)}
                    isTogglingHidden={togglingReviewId === review.id}
                    onReply={() => startReply(review)}
                  />

                  {isAdmin && replyingId === review.id && (
                    <div className="ml-12 flex flex-col gap-2 rounded-lg border border-gray-200 p-3 shadow-sm">
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <Store className="w-3.5 h-3.5" />
                        <span className="font-medium text-gray-700">
                          Reply as M. Store
                        </span>
                      </div>
                      <textarea
                        value={replyDraft}
                        onChange={(event) => setReplyDraft(event.target.value)}
                        rows={3}
                        maxLength={MAX_REVIEW_LENGTH}
                        placeholder="Write a public reply to this review..."
                        className="w-full rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-gray-500 resize-y"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-gray-400">
                          {replyDraft.length}/{MAX_REVIEW_LENGTH}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {review.adminReply && (
                            <button
                              type="button"
                              onClick={() => handleSaveReply(review.id, null)}
                              disabled={isSavingReply}
                              className="rounded-md px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                            >
                              Remove reply
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={cancelReply}
                            disabled={isSavingReply}
                            className="rounded-md ring-1 ring-gray-300 px-3 py-1.5 text-xs font-medium hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleSaveReply(review.id, replyDraft)
                            }
                            disabled={isSavingReply}
                            className="flex items-center gap-1 rounded-md bg-gray-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                          >
                            {isSavingReply && (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            )}
                            Save reply
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                  {confirmDelete &&
                    ownReview &&
                    review.userId === currentUserId && (
                      <div className="flex flex-wrap items-center gap-3 rounded-md bg-red-50 border border-red-100 px-3 py-2 text-xs text-red-600">
                        <span>Delete your review permanently?</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleDelete}
                            disabled={isDeleting}
                            className="rounded-md bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer flex items-center gap-1"
                          >
                            {isDeleting && (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            )}
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(false)}
                            disabled={isDeleting}
                            className="rounded-md border border-red-200 px-2 py-1 font-medium hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                </div>
              ))}
            </div>
          )}

          {/* FORM */}
          {isReviewsClosed && (
            <div className="rounded-lg border border-gray-100 bg-gray-50 px-4 py-3 text-sm text-gray-600">
              The shop has closed reviews for this product. Existing reviews are
              still visible.
            </div>
          )}

          {!currentUserId && !isReviewsClosed && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
              <span>Want to write a review?</span>
              <Link
                href="/sign-in"
                className="font-medium underline underline-offset-4 hover:text-gray-500"
              >
                Sign in to review this product
              </Link>
            </div>
          )}

          {showForm && (
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-3 rounded-lg border border-gray-100 shadow-lg p-4"
            >
              <h3 className="text-sm font-medium">
                {isEditing ? "Edit your review" : "Write a review"}
              </h3>

              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`Rate ${star} star${star === 1 ? "" : "s"}`}
                    className="cursor-pointer"
                  >
                    <Star
                      className={`w-6 h-6 transition-colors ${
                        star <= rating
                          ? "fill-yellow-400 text-yellow-400"
                          : "text-gray-300 hover:text-yellow-300"
                      }`}
                    />
                  </button>
                ))}
                <span className="ml-2 text-xs text-gray-500">
                  {rating > 0 ? `${rating}/5` : "Select a rating"}
                </span>
              </div>

              <textarea
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                rows={4}
                maxLength={MAX_REVIEW_LENGTH}
                placeholder="Share your experience with this product..."
                className="w-full rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-gray-500 resize-y"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-gray-400">
                  {comment.length}/{MAX_REVIEW_LENGTH}
                </span>
                <div className="flex items-center gap-2">
                  {isEditing && (
                    <button
                      type="button"
                      onClick={resetForm}
                      disabled={isSubmitting}
                      className="rounded-md ring-1 ring-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={!canSubmit || isSubmitting}
                    className="rounded-md bg-gray-800 px-4 py-2 text-sm font-medium text-white hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {isSubmitting && (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    )}
                    {isEditing ? "Save Changes" : "Submit Review"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  );
};

export default ProductReviews;
