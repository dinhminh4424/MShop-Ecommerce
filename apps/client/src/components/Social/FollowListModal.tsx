"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { socialFetch } from "@/lib/social-client";
import type { SocialFollowListType, SocialProfileType } from "@repo/types";
import { LoaderCircle, UserCheck, UserPlus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";

import Avatar from "./Avatar";

export type FollowListMode = "followers" | "following";

type FollowListModalProps = {
  userId: string;
  mode: FollowListMode;
  onClose: () => void;
  /** Báo cho hồ sơ cha khi trạng thái theo dõi thay đổi để làm mới số đếm */
  onFollowChanged: () => void;
};

const PAGE_SIZE = 20;

const TITLES: Record<FollowListMode, string> = {
  followers: "Người theo dõi",
  following: "Đang theo dõi",
};

const FollowListModal = ({
  userId,
  mode,
  onClose,
  onFollowChanged,
}: FollowListModalProps) => {
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();

  const [items, setItems] = useState<SocialProfileType[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Đóng bằng Escape và khoá cuộn trang phía sau
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    const previousOverflow = document.body.style.overflow;

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  // Nạp trang đầu tiên, huỷ request khi đổi hồ sơ/loại danh sách
  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      setIsLoading(true);
      setError(null);

      try {
        const res = await socialFetch(
          `/profiles/${userId}/${mode}?limit=${PAGE_SIZE}`,
          { signal: controller.signal },
        );
        const data = (await res.json()) as SocialFollowListType;

        if (controller.signal.aborted) return;

        setItems(data.items);
        setCursor(data.nextCursor);
      } catch (loadError) {
        if (controller.signal.aborted) return;

        setError(
          loadError instanceof Error
            ? loadError.message
            : "Không thể tải danh sách!",
        );
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    })();

    return () => controller.abort();
  }, [mode, userId]);

  const loadMore = useCallback(async () => {
    if (!cursor || isLoadingMore) return;

    setIsLoadingMore(true);

    try {
      const res = await socialFetch(
        `/profiles/${userId}/${mode}?limit=${PAGE_SIZE}&cursor=${encodeURIComponent(cursor)}`,
      );
      const data = (await res.json()) as SocialFollowListType;

      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.userId));

        return [
          ...prev,
          ...data.items.filter((item) => !seen.has(item.userId)),
        ];
      });
      setCursor(data.nextCursor);
    } catch (loadError) {
      toast.error(
        loadError instanceof Error
          ? loadError.message
          : "Không thể tải thêm!",
      );
    } finally {
      setIsLoadingMore(false);
    }
  }, [cursor, isLoadingMore, mode, userId]);

  const toggleFollow = async (profile: SocialProfileType) => {
    if (!isLoaded || busyUserId) return;

    if (!isSignedIn) {
      router.push("/sign-in");
      return;
    }

    setBusyUserId(profile.userId);

    try {
      const res = await socialFetch(`/profiles/${profile.userId}/follow`, {
        method: profile.isFollowing ? "DELETE" : "POST",
      });
      const updated = (await res.json()) as SocialProfileType;

      setItems((prev) =>
        prev.map((item) =>
          item.userId === updated.userId
            ? { ...item, isFollowing: updated.isFollowing }
            : item,
        ),
      );
      onFollowChanged();
    } catch (followError) {
      toast.error(
        followError instanceof Error
          ? followError.message
          : "Không thể thực hiện, vui lòng thử lại!",
      );
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={TITLES[mode]}
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[80vh] w-full max-w-md flex-col rounded-t-xl bg-white shadow-xl sm:rounded-xl"
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
          <h2 className="text-sm font-semibold">{TITLES[mode]}</h2>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-2">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <LoaderCircle className="h-5 w-5 animate-spin text-gray-400" />
            </div>
          ) : error ? (
            <p className="py-8 text-center text-sm text-red-600">{error}</p>
          ) : items.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-500">
              {mode === "followers"
                ? "Chưa có ai theo dõi hồ sơ này."
                : "Hồ sơ này chưa theo dõi ai."}
            </p>
          ) : (
            <ul className="flex flex-col">
              {items.map((profile) => (
                <li
                  key={profile.userId}
                  className="flex items-center gap-3 py-2.5"
                >
                  <Link href={`/social/u/${profile.userId}`} onClick={onClose}>
                    <Avatar
                      name={profile.name}
                      image={profile.image}
                      size={36}
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/social/u/${profile.userId}`}
                      onClick={onClose}
                      className="block truncate text-sm font-medium hover:underline"
                    >
                      {profile.name}
                    </Link>
                    {profile.username && (
                      <p className="truncate text-xs text-gray-500">
                        @{profile.username}
                      </p>
                    )}
                  </div>
                  {!profile.isMe && (
                    <button
                      type="button"
                      onClick={() => toggleFollow(profile)}
                      disabled={busyUserId === profile.userId || !isLoaded}
                      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium disabled:opacity-50 ${
                        profile.isFollowing
                          ? "border border-gray-300 text-gray-700 hover:bg-gray-50"
                          : "bg-gray-800 text-white hover:bg-gray-900"
                      }`}
                    >
                      {profile.isFollowing ? (
                        <UserCheck className="h-3 w-3" />
                      ) : (
                        <UserPlus className="h-3 w-3" />
                      )}
                      {profile.isFollowing ? "Đang theo dõi" : "Theo dõi"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {cursor && !isLoading && (
            <div className="flex justify-center py-3">
              <button
                type="button"
                onClick={loadMore}
                disabled={isLoadingMore}
                className="text-xs font-medium text-gray-600 hover:text-gray-900 disabled:opacity-50"
              >
                {isLoadingMore ? "Đang tải..." : "Xem thêm"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FollowListModal;
