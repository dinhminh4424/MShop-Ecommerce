import { CategoryType, ProductType, ProductsType } from "@repo/types";

export const defaultMockCategory: CategoryType = {
  id: 1,
  name: "Clothing",
  slug: "clothing",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  products: [],
};

export const createMockProduct = (
  data: Partial<ProductType> & {
    id: number;
    name: string;
    price: string;
  },
): ProductType => {
  const { id, name, price, ...rest } = data;
  return {
    shortDescription:
      "Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit.",
    description:
      "Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit. Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit.",
    sizes: ["s", "m", "l", "xl", "xxl"],
    colors: ["gray", "purple", "green"],
    images: {
      gray: "/products/1g.png",
      purple: "/products/1p.png",
      green: "/products/1gr.png",
    },
    categorySlug: defaultMockCategory.slug,
    reviewsClosed: false,
    stock: 100,
    sold: 0,
    movements: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    category: defaultMockCategory,
    ...rest,
    id,
    name,
    price,
  };
};

export const mockProducts: ProductsType = [
  createMockProduct({
    id: 123,
    name: "Adidas CoreFit T-Shirt",
    price: "39.9",
    sizes: ["s", "m", "l", "xl", "xxl"],
    colors: ["gray", "purple", "green"],
    images: {
      gray: "/products/1g.png",
      purple: "/products/1p.png",
      green: "/products/1gr.png",
    },
  }),
  createMockProduct({
    id: 2,
    name: "Puma Ultra Warm Zip",
    price: "59.9",
    sizes: ["s", "m", "l", "xl"],
    colors: ["gray", "green"],
    images: { gray: "/products/2g.png", green: "/products/2gr.png" },
  }),
  createMockProduct({
    id: 3,
    name: "Nike Air Essentials Pullover",
    price: "69.9",
    sizes: ["s", "m", "l"],
    colors: ["green", "blue", "black"],
    images: {
      green: "/products/3gr.png",
      blue: "/products/3b.png",
      black: "/products/3bl.png",
    },
  }),
  createMockProduct({
    id: 4,
    name: "Nike Dri Flex T-Shirt",
    price: "29.9",
    sizes: ["s", "m", "l"],
    colors: ["white", "pink"],
    images: { white: "/products/4w.png", pink: "/products/4p.png" },
  }),
  createMockProduct({
    id: 5,
    name: "Under Armour StormFleece",
    price: "49.9",
    sizes: ["s", "m", "l"],
    colors: ["red", "orange", "black"],
    images: {
      red: "/products/5r.png",
      orange: "/products/5o.png",
      black: "/products/5bl.png",
    },
  }),
  createMockProduct({
    id: 6,
    name: "Nike Air Max 270",
    price: "59.9",
    sizes: ["40", "42", "43", "44"],
    colors: ["gray", "white"],
    images: { gray: "/products/6g.png", white: "/products/6w.png" },
  }),
  createMockProduct({
    id: 7,
    name: "Nike Ultraboost Pulse",
    price: "69.9",
    sizes: ["40", "42", "43"],
    colors: ["gray", "pink"],
    images: { gray: "/products/7g.png", pink: "/products/7p.png" },
  }),
  createMockProduct({
    id: 8,
    name: "Levi’s Classic Denim",
    price: "59.9",
    sizes: ["s", "m", "l"],
    colors: ["blue", "green"],
    images: { blue: "/products/8b.png", green: "/products/8gr.png" },
  }),
];

export const mockProduct: ProductType = mockProducts[0]!;
