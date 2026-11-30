import type { Review } from "@repo/product-db";
import z from "zod";

export type ReviewType = Review;

export type ReviewSummaryType = {
  averageRating: number;
  totalReviews: number;
};

export type ProductReviewsType = {
  reviews: ReviewType[];
  summary: ReviewSummaryType;
};

// Admin table row: review kèm tên sản phẩm và trạng thái đánh giá của sản phẩm
export type AdminReviewType = ReviewType & {
  productName: string;
  productReviewsClosed: boolean;
};

export const MAX_REVIEW_LENGTH = 1000;

export const reviewFormSchema = z.object({
  rating: z
    .number({ message: "Rating is required!" })
    .int({ message: "Rating must be a whole number!" })
    .min(1, { message: "Please select a star rating!" })
    .max(5, { message: "Rating must be between 1 and 5!" }),
  comment: z
    .string({ message: "Comment is required!" })
    .trim()
    .min(1, { message: "Comment is required!" })
    .max(MAX_REVIEW_LENGTH, {
      message: `Comment must be at most ${MAX_REVIEW_LENGTH} characters!`,
    }),
});

export type ReviewFormType = z.infer<typeof reviewFormSchema>;

export const adminReplyFormSchema = z.object({
  reply: z
    .string()
    .trim()
    .min(1, { message: "Reply is required!" })
    .max(MAX_REVIEW_LENGTH, {
      message: `Reply must be at most ${MAX_REVIEW_LENGTH} characters!`,
    }),
});

export type AdminReplyFormType = z.infer<typeof adminReplyFormSchema>;
