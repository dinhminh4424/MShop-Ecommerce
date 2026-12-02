"use client";

import useCartStore from "@/stores/cartStore";
import { ProductType } from "@repo/types";
import { Minus, Plus, Share2, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "react-toastify";

const ProductInteraction = ({
  product,
  selectedSize,
  selectedColor,
}: {
  product: ProductType;
  selectedSize: string;
  selectedColor: string;
}) => {
  const { addToCart } = useCartStore();

  const router = useRouter();
  const pathname = usePathname();
  const searchParam = useSearchParams();

  const [quantity, setQuantity] = useState(1);

  const handleTypeChange = (type: string, value: string) => {
    const params = new URLSearchParams(searchParam.toString());
    params.set(type, value);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleQuantityChange = (type: string) => {
    setQuantity(
      type === "increment" ? quantity + 1 : quantity <= 0 ? 0 : quantity - 1,
    );
  };

  const handleAddToCart = () => {
    addToCart({
      ...product,
      quantity: quantity,
      selectedColor: selectedColor,
      selectedSize: selectedSize,
    });

    toast.success("Product added to cart");
  };

  return (
    <div className="flex flex-col gap-4 mt-4">
      {/* "SIZE" */}
      <div className="flex flex-col gap-2 text-sm">
        <span className="text-gray-500">SIZE</span>
        <div className="flex flex-wrap items-center gap-2 max-w-full">
          {product.sizes.map((size) => (
            <div
              key={size}
              className={`cursor-pointer border-1 p-[2px] ${selectedSize === size ? "border-gray-600" : "border-gray-300"}`}
              onClick={() => handleTypeChange("size", size)}
            >
              <div
                className={`w-6 h-6 text-center flex items-center justify-center ${selectedSize === size ? "bg-black text-white" : "bg-white text-black"}`}
              >
                {size.toUpperCase()}
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* "COLOR" */}
      <div className="flex flex-col gap-2 text-sm">
        <span className="text-gray-500">COLOR</span>
        <div className="flex flex-wrap items-center gap-2 max-w-full">
          {product.colors.map((color) => (
            <div
              key={color}
              className={`cursor-pointer border-1 p-[2px] ${selectedColor === color ? "border-gray-600" : "border-gray-300"}`}
              onClick={() => handleTypeChange("color", color)}
            >
              <div
                className={`w-6 h-6 `}
                style={{ backgroundColor: color }}
              ></div>
            </div>
          ))}
        </div>
      </div>
      {/* "QUANTITY" */}
      <div className="flex flex-col gap-2 text-sm">
        <span className="text-gray-500">QUANTITY</span>
        <div className="flex items-center gap-2">
          <button className="cursor-pointer border-1 border-gray-300 p-1">
            <Minus
              onClick={() => handleQuantityChange("decrement")}
              className="w-4 h-4"
            />
          </button>
          <span>{quantity}</span>
          <button className="cursor-pointer border-1 border-gray-300 p-1">
            <Plus
              onClick={() => handleQuantityChange("increment")}
              className="w-4 h-4"
            />
          </button>
        </div>
      </div>
      <button
        onClick={() => {
          handleAddToCart();
        }}
        className="bg-gray-800 text-white px-4 py-2 rounded-md shadow-lg flex items-center justify-center gap-2 cursor-pointer text-sm font-medium"
      >
        <Plus className="w-4 h-4" />
        Add To Card
      </button>
      <Link
        href={`/social?product=${product.id}`}
        className="ring-1 ring-gray-300 text-gray-700 px-4 py-2 rounded-md flex items-center justify-center gap-2 text-sm font-medium hover:bg-gray-50"
      >
        <Share2 className="w-4 h-4" />
        Chia sẻ lên cộng đồng
      </Link>
      <button
        onClick={() => {}}
        className="ring-1 ring-gray-400 shadow-lg text-gray-800 px-4 py-2 rounded-md flex items-center justify-center gap-2 text-sm font-medium"
      >
        <ShoppingCart className="w-4 h-4" />
        But This Item
      </button>
    </div>
  );
};

export default ProductInteraction;
