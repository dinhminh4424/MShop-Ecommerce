import { Request, Response } from "express";
import { db as Prisma } from "@repo/product-db";
import { producer } from "../utils/kafka";
import { StripeProductType } from "@repo/types";
import { cacheTtl, hashQuery, invalidateCache, remember } from "../utils/cache";

export const createProduct = async (req: Request, res: Response) => {
  try {
    const { colors, images } = req.body;

    if (!colors || !Array.isArray(colors) || colors.length === 0) {
      return res.status(400).json({ message: "Colors array is required!" });
    }

    if (!images || typeof images !== "object") {
      return res.status(400).json({ message: "Images Object is required!" });
    }

    const missingColors = colors.filter((color) => !(color in images));

    if (missingColors.length > 0) {
      return res.status(400).json({
        message: "Missing images for colors",
        missingColors,
      });
    }

    const product = await Prisma.orm.public.Product.create({
      ...req.body,
    });

    const stripeProduct: StripeProductType = {
      id: product.id.toString(),
      name: product.name,
      price: Number(product.price),
    };

    await producer.send("product.created", {
      value: stripeProduct,
    });

    await invalidateCache("products");

    res.status(201).json({
      message: "Product created successfully! 🎉",
      product: product,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to create product",
    });
  }
};
export const updateProduct = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const productId = Number(id);

    if (Number.isNaN(productId)) {
      return res.status(400).json({ message: "Invalid product id" });
    }

    const existing = await Prisma.orm.public.Product.where((product) =>
      product.id.eq(productId),
    ).first();

    if (!existing) {
      return res.status(404).json({ message: "Product not found" });
    }

    const { colors, images } = req.body;

    if (colors !== undefined) {
      if (!Array.isArray(colors) || colors.length === 0) {
        return res.status(400).json({ message: "Colors array is required!" });
      }

      const targetImages = images ?? existing.images;

      if (!targetImages || typeof targetImages !== "object") {
        return res.status(400).json({ message: "Images Object is required!" });
      }

      const missingColors = colors.filter(
        (color: string) => !(targetImages as Record<string, string>)[color],
      );

      if (missingColors.length > 0) {
        return res.status(400).json({
          message: "Missing images for colors",
          missingColors,
        });
      }
    }

    const updateProduct = await Prisma.orm.public.Product.where((product) =>
      product.id.eq(productId),
    ).update({
      name: req.body.name ?? existing.name,
      shortDescription: req.body.shortDescription ?? existing.shortDescription,
      description: req.body.description ?? existing.description,
      price: req.body.price ?? existing.price,
      categorySlug: req.body.categorySlug ?? existing.categorySlug,
      sizes: req.body.sizes ?? existing.sizes,
      colors: req.body.colors ?? existing.colors,
      images: req.body.images ?? existing.images,
    });

    // Stripe chỉ quan tâm tên và giá → chỉ phát event khi 2 field này đổi
    if (!updateProduct) {
      return res.status(404).json({ message: "Product not found" });
    }

    const nameChanged = existing.name !== updateProduct.name;
    const priceChanged = Number(existing.price) !== Number(updateProduct.price);

    if (nameChanged || priceChanged) {
      const stripeProduct: StripeProductType = {
        id: updateProduct.id.toString(),
        name: updateProduct.name,
        price: Number(updateProduct.price),
      };

      await producer.send("product.updated", {
        value: stripeProduct,
      });
    }

    await invalidateCache("products");

    res.status(200).json({
      message: "Product update successfully! 🎉",
      product: updateProduct,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to update product",
    });
  }
};
export const deleteProduct = async (req: Request, res: Response) => {
  const { id } = req.params;

  const deleteProduct = await Prisma.orm.public.Product.where((product) =>
    product.id.eq(Number(id)),
  ).delete();

  await producer.send("product.deleted", {
    value: Number(id),
  });

  await invalidateCache("products");

  res.status(201).json({
    message: "Product delete successfully! 🎉",
    product: deleteProduct,
  });
};
export const updateProductReviewsStatus = async (
  req: Request,
  res: Response,
) => {
  try {
    const { id } = req.params;
    const productId = Number(id);

    if (Number.isNaN(productId)) {
      return res.status(400).json({ message: "Invalid product id" });
    }

    const { reviewsClosed } = req.body;

    if (typeof reviewsClosed !== "boolean") {
      return res
        .status(400)
        .json({ message: "reviewsClosed must be a boolean" });
    }

    const existing = await Prisma.orm.public.Product.where((product) =>
      product.id.eq(productId),
    ).first();

    if (!existing) {
      return res.status(404).json({ message: "Product not found" });
    }

    const product = await Prisma.orm.public.Product.where((item) =>
      item.id.eq(productId),
    ).update({ reviewsClosed });

    await invalidateCache("products");

    res.status(200).json({
      message: reviewsClosed
        ? "Product reviews closed successfully! 🔒"
        : "Product reviews opened successfully! 🔓",
      product,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to update product reviews status",
    });
  }
};
export const getProducts = async (req: Request, res: Response) => {
  const { sort, category, search, limit } = req.query;

  // Query khác nhau → key khác nhau; hash để key ngắn và không chứa ký tự lạ.
  const cacheKey = `list:${hashQuery({ sort, category, search, limit })}`;

  try {
    const { value: result, hit } = await remember({
      scope: "products",
      name: cacheKey,
      ttl: cacheTtl.products,
      load: async () => {
        let products = Prisma.orm.public.Product;

        // Filter category
        if (category && category !== "all") {
          products = products.where((product) =>
            product.categorySlug.eq(category as string),
          );
        }

        // Search
        if (search) {
          products = products.where((product) =>
            product.name.ilike(`%${search}%`),
          );
        }

        // Sort
        if (sort === "asc") {
          products = products.orderBy((product) => product.price.asc());
        } else if (sort === "desc") {
          products = products.orderBy((product) => product.price.desc());
        } else if (sort === "oldest") {
          products = products.orderBy((product) => product.createdAt.asc());
        } else {
          products = products.orderBy((product) => product.createdAt.desc());
        }

        // Limit
        if (limit) {
          products = products.limit(Number(limit));
        }

        return products.all();
      },
    });

    res.set("X-Cache", hit ? "HIT" : "MISS");
    res.status(200).json({
      message: "Get Products successfully! 🎉",
      products: result,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to get products",
    });
  }
};
export const getProduct = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const productId = Number(id);

    if (Number.isNaN(productId)) {
      return res.status(400).json({ message: "Invalid product id" });
    }

    const { value: product, hit } = await remember({
      scope: "products",
      name: `item:${productId}`,
      ttl: cacheTtl.product,
      load: () =>
        Prisma.orm.public.Product.where((item) =>
          item.id.eq(productId),
        ).first(),
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.set("X-Cache", hit ? "HIT" : "MISS");
    res.status(200).json({
      message: "Get Product successfully! 🎉",
      product: product,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to get product",
    });
  }
};
