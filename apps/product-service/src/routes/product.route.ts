import { Router } from "express";
import {
  checkProductStock,
  createProduct,
  deleteProduct,
  getProduct,
  getProducts,
  updateProduct,
  updateProductReviewsStatus,
} from "../controllers/product.controller";
import { shouldBeAdmin, shouldBeUser } from "../middleware/authMiddleware";

const router: Router = Router();

router.post("/", shouldBeAdmin, createProduct);
router.put("/:id", shouldBeAdmin, updateProduct);
router.patch("/:id/reviews-status", shouldBeAdmin, updateProductReviewsStatus);
// payment-service gọi trước khi tạo phiên Stripe để chặn bán quá tồn kho
router.post("/stock/check", shouldBeUser, checkProductStock);
router.delete("/:id", shouldBeAdmin, deleteProduct);
router.get("/", getProducts);
router.get("/:id", getProduct);

export default router;
