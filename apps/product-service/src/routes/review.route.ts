import { Router } from "express";
import {
  createReview,
  deleteReview,
  getProductReviews,
  getReviews,
  replyToReview,
  updateReview,
  updateReviewVisibility,
} from "../controllers/review.controller";
import { shouldBeAdmin, shouldBeUser } from "../middleware/authMiddleware";

const router: Router = Router();

router.get("/", shouldBeAdmin, getReviews);
router.get("/product/:productId", getProductReviews);
router.post("/", shouldBeUser, createReview);
router.put("/:id", shouldBeUser, updateReview);
router.patch("/:id/visibility", shouldBeAdmin, updateReviewVisibility);
router.patch("/:id/reply", shouldBeAdmin, replyToReview);
router.delete("/:id", shouldBeUser, deleteReview);

export default router;
