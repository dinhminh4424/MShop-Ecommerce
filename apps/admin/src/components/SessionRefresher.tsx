"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Access token trên cookie đã hết hạn nhưng vẫn còn refresh token:
 * gia hạn phiên trên client rồi render lại Server Component thay vì
 * đá người dùng về /sign-in.
 */
const SessionRefresher = () => {
  const { isLoaded, isSignedIn, refreshSession } = useAuth();
  const router = useRouter();
  const startedRef = useRef(false);

  useEffect(() => {
    if (!isLoaded || startedRef.current) return;

    startedRef.current = true;

    void (async () => {
      // AuthProvider đã gia hạn + ghi cookie mới → chỉ cần render lại
      if (isSignedIn) {
        router.refresh();
        return;
      }

      const next = await refreshSession();

      if (next) {
        router.refresh();
      } else {
        router.replace("/sign-in");
      }
    })();
  }, [isLoaded, isSignedIn, refreshSession, router]);

  return (
    <div className="flex h-svh items-center justify-center">
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      <span className="sr-only">Đang gia hạn phiên đăng nhập...</span>
    </div>
  );
};

export default SessionRefresher;
