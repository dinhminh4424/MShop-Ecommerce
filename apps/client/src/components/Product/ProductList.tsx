import { ProductType } from "@repo/types";
import { productServiceUrl } from "@/lib/service-url";
import Categories from "../Categories";
import ProductCard from "./ProductCard";
import Link from "next/link";
import Filter from "./Filter";

const fetchData = async ({
  category,
  sort,
  search,
  params,
}: {
  category?: string;
  sort?: string;
  search?: string;
  params: "home" | "products";
}) => {
  const res = await fetch(
    `${productServiceUrl}/products?${category ? `category=${category}` : ""}${search ? `&search=${search}` : ""}&sort=${sort || "newest"}${params === "home" ? "&limit=8" : ""}`,
  );

  const products = (await res.json()).products;

  // console.log("Res: ", await res.json());
  const data: ProductType[] = products;

  return data;
};

const ProductList = async ({
  category,
  sort,
  search,
  params,
}: {
  category: string;
  sort?: string;
  search?: string;
  params: "home" | "products";
}) => {
  const products = await fetchData({ category, sort, search, params });

  return (
    <div className="w-full">
      <Categories />

      {params === "products" && <Filter />}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-12">
        {products.map((product) => {
          return <ProductCard key={product.id} product={product} />;
        })}
      </div>
      <Link
        href={category ? `/products?category=${category}` : "/products"}
        className="flex justify-end underline text-sm text-gray-500 mt-4"
      >
        View All Products
      </Link>
    </div>
  );
};

export default ProductList;
