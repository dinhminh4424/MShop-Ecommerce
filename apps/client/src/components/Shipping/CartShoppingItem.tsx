import { CartItemType } from "@repo/types";
import { Trash } from "lucide-react";
import Image from "next/image";
import React from "react";

const CartShoppingItem = ({
  product,
  removeFromCart,
}: {
  product: CartItemType;
  removeFromCart: (product: CartItemType) => void;
}) => {
  // Ảnh theo màu đã chọn, không có thì lấy ảnh đầu tiên (tránh `src=""`).
  const images = (product.images ?? {}) as Record<string, string>;
  const imageSrc = images[product.selectedColor] ?? Object.values(images)[0];

  return (
    <div className="flex justify-between items-center">
      {/* IMAGE AND DETAILS */}
      <div className="flex gap-8">
        {/* IMAGE */}
        <div className="relative w-32 h-32 bg-gray-50 rounded-lg overflow-hidden ">
          {imageSrc && (
            <Image
              src={imageSrc}
              alt={product.name}
              fill
              className="object-contain"
            />
          )}
        </div>
        {/* DETAILS */}
        <div className="flex flex-col justify-between">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium">{product.name}</p>
            <p className="text-xs text-gray-500">
              Quantity: {product.quantity}
            </p>
            <p className="text-xs text-gray-500">
              Size: {product.selectedSize}
            </p>
            <p className="text-xs text-gray-500">
              Color: {product.selectedColor}
            </p>
          </div>
          <p className="font-medium">
            ${(Number(product.price) * product.quantity).toFixed(2)}
          </p>
        </div>
      </div>
      {/* BUTTONS */}
      <button
        onClick={() => removeFromCart(product)}
        className="w-8 h-8 rounded-full bg-red-100 hover:bg-red-200 transition-all duration-300  text-red-400 flex items-center justify-center cursor-pointer"
      >
        <Trash className="w-3 h-3" />
      </button>
    </div>
  );
};

export default CartShoppingItem;
