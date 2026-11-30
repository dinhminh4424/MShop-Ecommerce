"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { useRouter } from "next/navigation";

const STORE_URL = process.env.NEXT_PUBLIC_STORE_URL ?? "http://localhost:3002";

const PageUnauthorized = () => {
  const router = useRouter();
  const { signOut, user } = useAuth();

  const signOutWeb = async () => {
    // Chờ xoá cookie xong mới điều hướng để trang /sign-in không đọc cookie cũ
    await signOut();
    router.push("/sign-in");
    router.refresh();
  };

  return (
    <div className="flex flex-col items-center justify-center h-screen gap-4">
      <h1 className="text-xl font-medium">YOU DO NOT HAVE ACCESS!</h1>
      <p className="text-sm text-muted-foreground">
        Tài khoản {user?.email ? <b>{user.email}</b> : "hiện tại"} không có
        quyền truy cập dashboard. Phiên đăng nhập ở cửa hàng vẫn được giữ
        nguyên.
      </p>
      <div className="flex gap-2">
        <a
          href={STORE_URL}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Quay lại cửa hàng
        </a>
        <button
          onClick={signOutWeb}
          className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          Đăng nhập tài khoản admin khác
        </button>
      </div>
    </div>
  );
};

export default PageUnauthorized;
