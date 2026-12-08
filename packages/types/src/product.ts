import type { Product, Category } from "@repo/product-db";
import z from "zod";

export type ProductType = Product;
export type ProductsType = Product[];

export type StripeProductType = {
  id: string;
  name: string;
  price: number;
};

// Kiểm tra tồn kho trước khi tạo phiên thanh toán.
export type StockCheckItemType = {
  productId: number;
  quantity: number;
};

export type StockShortageType = {
  productId: number;
  name: string;
  requested: number;
  available: number;
};

export const colors = [
  "blue",
  "green",
  "red",
  "yellow",
  "purple",
  "orange",
  "pink",
  "brown",
  "gray",
  "black",
  "white",
] as const;

export const sizes = [
  "xs",
  "s",
  "m",
  "l",
  "xl",
  "xxl",
  "34",
  "35",
  "36",
  "37",
  "38",
  "39",
  "40",
  "41",
  "42",
  "43",
  "44",
  "45",
  "46",
  "47",
  "48",
] as const;

export const ProductFormSchema = z
  .object({
    name: z
      .string({ message: "Product name is required!" })
      .min(1, { message: "Product name is required!" }),
    shortDescription: z
      .string({ message: "Short description is required!" })
      .min(1, { message: "Short description is required!" })
      .max(60),
    description: z
      .string({ message: "Description is required!" })
      .min(1, { message: "Description is required!" }),
    price: z
      .number({ message: "Price is required!" })
      .min(1, { message: "Price is required!" }),
    stock: z
      .number({ message: "Stock is required!" })
      .int({ message: "Stock must be an integer!" })
      .min(0, { message: "Stock cannot be negative!" }),
    categorySlug: z
      .string({ message: "CategorySlug is required!" })
      .min(1, { message: "CategorySlug is required!" }),
    sizes: z
      .array(z.enum(sizes))
      .min(1, { message: "At least one size is required!" }),
    colors: z
      .array(z.enum(colors))
      .min(1, { message: "At least one color is required!" }),
    images: z.record(z.string(), z.string(), {
      message: "Image for each color is required!",
    }),
  })
  .refine(
    (data) => {
      const missingImages = data.colors.filter(
        (color) => !data.images?.[color],
      );

      return missingImages.length === 0;
    },
    { message: "Image is required for each selected color!", path: ["images"] },
  );

// CATEGORY
export type CategoryType = Category;

export const categoryFormSchema = z.object({
  name: z
    .string({ message: "Name is Required!" })
    .min(1, { message: " Name must be at least 1 characters!" }),
  slug: z
    .string({ message: "Slug is Required!" })
    .min(1, { message: " Slug must be at least 1 characters!" }),
});
