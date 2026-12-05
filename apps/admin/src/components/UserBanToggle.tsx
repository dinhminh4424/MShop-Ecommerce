"use client";

import { authApi } from "@/lib/api";
import type { AuthUser } from "@repo/types";
import { useMutation } from "@tanstack/react-query";
import { Ban, Loader2, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "react-toastify";
import { useAuth } from "./providers/AuthProvider";
import ConfirmDialog from "./ConfirmDialog";
import { Button } from "./ui/button";

type UserBanToggleProps = {
  user: AuthUser;
};

/**
 * Nút Ban / Unban trên trang chi tiết user.
 * Gọi PATCH /users/:id với `banned` — auth-service thu hồi mọi refresh token
 * của user đó nên phiên đang đăng nhập bị đá ra ngay.
 */
const UserBanToggle = ({ user }: UserBanToggleProps) => {
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const isSelf = currentUser?.id === user.id;
  const nextBanned = !user.banned;

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${authApi}/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ banned: nextBanned }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);

        throw new Error(
          body?.message ??
            (nextBanned ? "Failed to ban user!" : "Failed to unban user!"),
        );
      }
    },
    onSuccess: () => {
      toast.success(nextBanned ? "User banned" : "User unbanned");
      setConfirmOpen(false);
      router.refresh();
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Something went wrong!",
      );
    },
  });

  return (
    <>
      <Button
        variant={user.banned ? "outline" : "destructive"}
        disabled={isSelf || mutation.isPending}
        title={isSelf ? "You cannot ban your own account" : undefined}
        onClick={() => setConfirmOpen(true)}
      >
        {mutation.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : user.banned ? (
          <ShieldCheck className="h-4 w-4" />
        ) : (
          <Ban className="h-4 w-4" />
        )}
        {user.banned ? "Unban user" : "Ban user"}
      </Button>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={nextBanned ? `Ban ${user.username}?` : `Unban ${user.username}?`}
        description={
          nextBanned
            ? "The account will be signed out of every device and cannot sign in again until it is unbanned."
            : "The account will be able to sign in and use the store normally again."
        }
        confirmLabel={nextBanned ? "Ban user" : "Unban user"}
        confirmVariant={nextBanned ? "destructive" : "default"}
        pendingLabel={nextBanned ? "Banning..." : "Unbanning..."}
        isPending={mutation.isPending}
        onConfirm={() => mutation.mutate()}
      />
    </>
  );
};

export default UserBanToggle;
