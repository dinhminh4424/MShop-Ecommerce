import { db } from "@repo/product-db";
import { Request, Response } from "express";
import { cacheTtl, invalidateCache, remember } from "../utils/cache";

export const createCategory = async (req: Request, res: Response) => {
  try {
    const category = await db.orm.public.Category.create({
      ...req.body,
    });

    await invalidateCache("categories");

    res.status(201).json({
      message: "Category created successfully! 🎉",
      category: category,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to create category",
    });
  }
};
export const updateCategory = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const categoryId = Number(id);

    if (Number.isNaN(categoryId)) {
      return res.status(400).json({ message: "Invalid category id" });
    }

    const existing = await db.orm.public.Category.where((category) =>
      category.id.eq(categoryId),
    ).first();

    if (!existing) {
      return res.status(404).json({ message: "Category not found" });
    }

    const { name, slug } = req.body;

    if (!name && !slug) {
      return res
        .status(400)
        .json({ message: "Category name or slug is required!" });
    }

    // Slug là khoá ngoại của Product nên không đổi được khi còn sản phẩm dùng
    if (slug && slug !== existing.slug) {
      const products = await db.orm.public.Product.where((product) =>
        product.categorySlug.eq(existing.slug),
      ).all();

      if (products.length > 0) {
        return res.status(409).json({
          message: `Cannot change slug: ${products.length} product(s) still use "${existing.slug}"`,
        });
      }
    }

    const updateCategory = await db.orm.public.Category.where((category) =>
      category.id.eq(categoryId),
    ).update({
      name: name ?? existing.name,
      slug: slug ?? existing.slug,
    });

    await invalidateCache("categories");

    res.status(200).json({
      message: "Category update successfully! 🎉",
      category: updateCategory,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to update category",
    });
  }
};
export const deleteCategory = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const categoryId = Number(id);

    if (Number.isNaN(categoryId)) {
      return res.status(400).json({ message: "Invalid category id" });
    }

    const existing = await db.orm.public.Category.where((category) =>
      category.id.eq(categoryId),
    ).first();

    if (!existing) {
      return res.status(404).json({ message: "Category not found" });
    }

    // Slug là khoá ngoại của Product nên không xoá được khi còn sản phẩm dùng
    const products = await db.orm.public.Product.where((product) =>
      product.categorySlug.eq(existing.slug),
    ).all();

    if (products.length > 0) {
      return res.status(409).json({
        message: `Cannot delete: ${products.length} product(s) still use "${existing.slug}"`,
      });
    }

    await db.orm.public.Category.where((category) =>
      category.id.eq(categoryId),
    ).delete();

    await invalidateCache("categories");

    res.status(200).json({
      message: "Category deleted successfully! 🎉",
      category: existing,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to delete category",
    });
  }
};
export const getCategories = async (req: Request, res: Response) => {
  try {
    const { value: categories, hit } = await remember({
      scope: "categories",
      name: "list",
      ttl: cacheTtl.categories,
      load: () => db.orm.public.Category.all(),
    });

    res.set("X-Cache", hit ? "HIT" : "MISS");
    res.status(200).json({
      message: "Get Categories successfully! 🎉",
      categories: categories,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Failed to get categories",
    });
  }
};
export const getCategory = async (req: Request, res: Response) => {};
