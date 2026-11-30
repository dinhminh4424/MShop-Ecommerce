"use client";

import useCartStore from "@/stores/cartStore";
import { ProductType } from "@repo/types";
import { ShoppingCart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { toast } from "react-toastify";

const ProductCard = ({ product }: { product: ProductType }) => {
  const [productType, setProductType] = useState({
    size: product.sizes[0]!,
    color: product.colors[0]!,
  });

  const handleProductTypeChange = (type: "size" | "color", value: string) => {
    setProductType((prev) => ({ ...prev, [type]: value }));
  };

  const { addToCart } = useCartStore();

  // Ảnh theo màu đang chọn, không có thì lấy ảnh đầu tiên. Không bao giờ truyền
  // chuỗi rỗng vào `src` (React cảnh báo + browser tải lại cả trang).
  const images = (product.images ?? {}) as Record<string, string>;
  const imageSrc = images[productType.color] ?? Object.values(images)[0];

  const handleAddToCart = () => {
    addToCart({
      ...product,
      quantity: 1,
      selectedColor: productType.color ?? "",
      selectedSize: productType.size ?? "",
    });
    toast.success("Product Add To Cart!!!");
  };

  return (
    <div className="shadow-lg rounded-lg overflow-hidden">
      <Link href={`/products/${product.id}`}>
        {/* IMAGE */}
        <div className="relative aspect-[2/3] bg-gray-100">
          {imageSrc && (
            <Image
              src={imageSrc}
              alt={product.name}
              fill
              className="object-cover hover:scale-105 transition-all duration-300"
            />
          )}
        </div>
      </Link>
      {/* DETAILS */}
      <div className="flex flex-col gap-4 p-4">
        <h1 className="font-medium">{product.name}</h1>
        <p className="text-sm text-gray-500">{product.shortDescription}</p>
        {/* PRODUCT TYPE */}
        <div className="flex items-center gap-4 text-sm">
          {/* SIZE */}
          <div className="flex flex-col gap-1">
            <span className="text-gray-500">Size</span>
            <select
              name="size"
              className="ring ring-gray-300 rounded-md px-2 py-1"
              value={productType.size}
              onChange={(e) => handleProductTypeChange("size", e.target.value)}
            >
              {product.sizes.map((size) => (
                <option key={size} value={size}>
                  {size.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
          {/* COLOR */}
          <div className="flex flex-col gap-1">
            <span className="text-gray-500">Color</span>
            <div className="flex gap-2">
              {product.colors.map((color) => (
                <div
                  key={color}
                  className={`cursor-pointer border-1 ${color === productType.color ? "border-gray-400" : "border-gray-200"} rounded-full p-[1.2px]`}
                  onClick={() => handleProductTypeChange("color", color)}
                >
                  <div
                    className="w-[14px] h-[14px] rounded-full"
                    style={{ backgroundColor: color }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
        {/* PRICE AND ADD TO CART */}
        <div className="flex items-center justify-between ">
          <span className="font-medium">
            ${Number(product.price).toFixed(2)}
          </span>
          <button
            onClick={handleAddToCart}
            className="ring ring-1 ring-gray-300 shadow-lg rounded-md px-2 py-1 text-sm cursor-pointer  hover:text-white hover:bg-black transition-all duration-300 flex items-center gap-2"
          >
            <ShoppingCart className="w-4 h-4" />
            Add to Cart
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
