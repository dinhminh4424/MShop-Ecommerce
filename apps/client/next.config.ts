import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  transpilePackages: ["@repo/auth", "@repo/types"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.pexels.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      // Ảnh sản phẩm seed bởi E2E lưu URL tuyệt đối theo máy dev
      {
        protocol: "http",
        hostname: "localhost",
        port: "3002",
      },
    ],
  },
};

export default nextConfig;
