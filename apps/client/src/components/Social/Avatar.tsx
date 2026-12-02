"use client";

import { resolveSocialMedia } from "@/lib/social-client";

/** Avatar dùng chung: ảnh nếu có, không thì chữ cái đầu của tên. */
const Avatar = ({
  name,
  image,
  size = 40,
  className = "",
}: {
  name: string;
  image?: string;
  size?: number;
  className?: string;
}) => {
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={resolveSocialMedia(image)}
        alt={name}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      style={{ width: size, height: size, fontSize: Math.max(size / 2.4, 11) }}
      className={`flex shrink-0 items-center justify-center rounded-full bg-gray-800 font-medium text-white ${className}`}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </div>
  );
};

export default Avatar;
