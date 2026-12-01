"use client";

import { Package } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

/**
 * Ảnh sản phẩm trong trang đơn hàng.
 *
 * Ảnh được tra từ catalog nên có thể lỗi (sản phẩm đã xoá, URL cũ, file bị
 * thay) — khi tải hỏng thì hiện icon thay vì khung alt text vỡ.
 */
const OrderItemImage = ({ src, alt }: { src?: string; alt: string }) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <Package className="w-5 h-5 text-gray-400" />
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes="56px"
      className="object-cover"
      onError={() => setFailed(true)}
    />
  );
};

export default OrderItemImage;
