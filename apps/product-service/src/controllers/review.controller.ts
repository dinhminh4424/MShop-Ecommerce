import { Request, Response } from "express";
import { db as Prisma } from "@repo/product-db";
import { MAX_REVIEW_LENGTH } from "@repo/types";

const isAdmin = (req: Request) => req.role === "admin";

// Tên hiển thị lấy từ JWT claim `name` (auth-service set lúc login)
const getDisplayName = (req: Request) => req.userName?.trim() || "Anonymous";

const validateReviewInput = (
  rating: unknown,
  comment: unknown,
):
  | { ok: false; error: string }
  | { ok: true; rating: number; comment: string } => {
  const parsedRating = Number(rating);
  const parsedComment = typeof comment === "string" ? comment.trim() : "";

  if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
    return { ok: false, error: "Rating must be an integer between 1 and 5!" };
  }

  if (!parsedComment) {
    return { ok: false, error: "Comment is required!" };
  }

  if (parsedComment.length > MAX_REVIEW_LENGTH) {
    return {
      ok: false,
      error: `Comment must be at most ${MAX_REVIEW_LENGTH} characters!`,
    };
  }

  return { ok: true, rating: parsedRating, comment: parsedComment };
};

// GET /reviews/product/:productId — public
export const getProductReviews = async (req: Request, res: Response) => {
  try {
    const productId = Number(req.params.productId);

    if (Number.isNaN(productId)) {
      return res.status(400).json({ message: "Invalid product id" });
    }

    const allReviews = await Prisma.orm.public.Review.where((review) =>
      review.productId.eq(productId),
    )
      .orderBy((review) => review.createdAt.desc())
      .all();

    // Đánh giá bị ẩn không hiển thị công khai, trừ khi chính người viết hoặc admin đang xem
    const requesterId = req.userId;
    const requesterIsAdmin = isAdmin(req);

    const visibleReviews = allReviews.filter((review) => !review.isHidden);

    const reviews = requesterIsAdmin
      ? allReviews
      : requesterId
        ? allReviews.filter(
            (review) => !review.isHidden || review.userId === requesterId,
          )
        : visibleReviews;

    const totalReviews = visibleReviews.length;
    const averageRating =
      totalReviews === 0
        ? 0
        : Math.round(
            (visibleReviews.reduce((sum, review) => sum + review.rating, 0) /
              totalReviews) *
              10,
          ) / 10;

    res.status(200).json({
      message: "Get product reviews successfully! 🎉",
      reviews,
      summary: { averageRating, totalReviews },
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to get product reviews",
    });
  }
};

// GET /reviews — admin
export const getReviews = async (req: Request, res: Response) => {
  try {
    const reviews = await Prisma.orm.public.Review.orderBy((review) =>
      review.createdAt.desc(),
    ).all();

    res.status(200).json({
      message: "Get reviews successfully! 🎉",
      reviews,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to get reviews",
    });
  }
};

// POST /reviews — logged in user
export const createReview = async (req: Request, res: Response) => {
  try {
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({ message: "YOU ARE NOT LOGGED IN!" });
    }

    const productId = Number(req.body?.productId);

    if (Number.isNaN(productId)) {
      return res.status(400).json({ message: "Invalid product id" });
    }

    const input = validateReviewInput(req.body?.rating, req.body?.comment);

    if (!input.ok) {
      return res.status(400).json({ message: input.error });
    }

    const product = await Prisma.orm.public.Product.where((item) =>
      item.id.eq(productId),
    ).first();

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    if (product.reviewsClosed) {
      return res.status(403).json({
        message: "Reviews are closed for this product!",
      });
    }

    const productReviews = await Prisma.orm.public.Review.where((review) =>
      review.productId.eq(productId),
    ).all();

    const existing = productReviews.find((review) => review.userId === userId);

    if (existing) {
      return res.status(409).json({
        message: existing.isHidden
          ? "Your review was hidden by the shop. Please edit it instead of posting a new one!"
          : "You have already reviewed this product!",
        review: existing,
      });
    }

    const userName = getDisplayName(req);

    const review = await Prisma.orm.public.Review.create({
      productId,
      userId,
      userName,
      rating: input.rating,
      comment: input.comment,
    });

    res.status(201).json({
      message: "Review created successfully! 🎉",
      review,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to create review",
    });
  }
};

// PUT /reviews/:id — review owner (or admin)
export const updateReview = async (req: Request, res: Response) => {
  try {
    const userId = req.userId;
    const reviewId = Number(req.params.id);

    if (!userId) {
      return res.status(401).json({ message: "YOU ARE NOT LOGGED IN!" });
    }

    if (Number.isNaN(reviewId)) {
      return res.status(400).json({ message: "Invalid review id" });
    }

    const existing = await Prisma.orm.public.Review.where((review) =>
      review.id.eq(reviewId),
    ).first();

    if (!existing) {
      return res.status(404).json({ message: "Review not found" });
    }

    if (existing.userId !== userId && !isAdmin(req)) {
      return res.status(403).json({ message: "UNAUTHORIZED!" });
    }

    if (!isAdmin(req)) {
      const product = await Prisma.orm.public.Product.where((item) =>
        item.id.eq(existing.productId),
      ).first();

      if (product?.reviewsClosed) {
        return res.status(403).json({
          message: "Reviews are closed for this product!",
        });
      }
    }

    const input = validateReviewInput(
      req.body?.rating ?? existing.rating,
      req.body?.comment ?? existing.comment,
    );

    if (!input.ok) {
      return res.status(400).json({ message: input.error });
    }

    // Người dùng sửa lại đánh giá của mình thì đánh giá được hiển thị trở lại
    const review = await Prisma.orm.public.Review.where((item) =>
      item.id.eq(reviewId),
    ).update({
      rating: input.rating,
      comment: input.comment,
      ...(existing.userId === userId ? { isHidden: false } : {}),
    });

    res.status(200).json({
      message: "Review updated successfully! 🎉",
      review,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to update review",
    });
  }
};

// DELETE /reviews/:id — review owner (or admin)
export const deleteReview = async (req: Request, res: Response) => {
  try {
    const userId = req.userId;
    const reviewId = Number(req.params.id);

    if (!userId) {
      return res.status(401).json({ message: "YOU ARE NOT LOGGED IN!" });
    }

    if (Number.isNaN(reviewId)) {
      return res.status(400).json({ message: "Invalid review id" });
    }

    const existing = await Prisma.orm.public.Review.where((review) =>
      review.id.eq(reviewId),
    ).first();

    if (!existing) {
      return res.status(404).json({ message: "Review not found" });
    }

    if (existing.userId !== userId && !isAdmin(req)) {
      return res.status(403).json({ message: "UNAUTHORIZED!" });
    }

    const review = await Prisma.orm.public.Review.where((item) =>
      item.id.eq(reviewId),
    ).delete();

    res.status(200).json({
      message: "Review deleted successfully! 🎉",
      review,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to delete review",
    });
  }
};

// PATCH /reviews/:id/visibility — admin
export const updateReviewVisibility = async (req: Request, res: Response) => {
  try {
    const reviewId = Number(req.params.id);

    if (Number.isNaN(reviewId)) {
      return res.status(400).json({ message: "Invalid review id" });
    }

    const { isHidden } = req.body;

    if (typeof isHidden !== "boolean") {
      return res.status(400).json({ message: "isHidden must be a boolean" });
    }

    const existing = await Prisma.orm.public.Review.where((review) =>
      review.id.eq(reviewId),
    ).first();

    if (!existing) {
      return res.status(404).json({ message: "Review not found" });
    }

    const review = await Prisma.orm.public.Review.where((item) =>
      item.id.eq(reviewId),
    ).update({ isHidden });

    res.status(200).json({
      message: isHidden
        ? "Review hidden successfully! 🙈"
        : "Review visible successfully! 👀",
      review,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to update review visibility",
    });
  }
};

// PATCH /reviews/:id/reply — admin
export const replyToReview = async (req: Request, res: Response) => {
  try {
    const reviewId = Number(req.params.id);

    if (Number.isNaN(reviewId)) {
      return res.status(400).json({ message: "Invalid review id" });
    }

    const rawReply = req.body?.reply;

    if (rawReply !== null && typeof rawReply !== "string") {
      return res
        .status(400)
        .json({ message: "reply must be a string or null" });
    }

    const reply = typeof rawReply === "string" ? rawReply.trim() : "";

    if (reply.length > MAX_REVIEW_LENGTH) {
      return res.status(400).json({
        message: `Reply must be at most ${MAX_REVIEW_LENGTH} characters!`,
      });
    }

    const existing = await Prisma.orm.public.Review.where((review) =>
      review.id.eq(reviewId),
    ).first();

    if (!existing) {
      return res.status(404).json({ message: "Review not found" });
    }

    const review = await Prisma.orm.public.Review.where((item) =>
      item.id.eq(reviewId),
    ).update({
      adminReply: reply || null,
      adminRepliedAt: reply ? new Date().toISOString() : null,
    });

    res.status(200).json({
      message: reply
        ? "Reply saved successfully! 💬"
        : "Reply removed successfully!",
      review,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to save review reply",
    });
  }
};
