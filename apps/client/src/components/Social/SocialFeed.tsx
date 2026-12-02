"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { productApi } from "@/lib/api";
import {
  displayNameOf,
  socialFetch,
} from "@/lib/social-client";
import { useSocialSocket } from "@/lib/use-social-socket";
import type {
  SocialPostType,
  SocialProductRefType,
  SocialProfileType,
} from "@repo/types";
import { LoaderCircle, Sparkles, UserPlus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";

import Avatar from "./Avatar";
import Composer from "./Composer";
import PostCard from "./PostCard";

type FeedScope = "all" | "following";

type ProductResponse = {
  product?: {
    id: string;
    name: string;
    price: number | string;
    images?: Record<string, string>;
  };
};

const SocialFeed = () => {
  const { isLoaded, isSignedIn, user } = useAuth();
  const searchParams = useSearchParams();
  const sharedProductId = searchParams.get("product");

  const [scope, setScope] = useState<FeedScope>("all");
  const [posts, setPosts] = useState<SocialPostType[]>([]);
  const [suggestions, setSuggestions] = useState<SocialProfileType[]>([]);
  const [sharedProduct, setSharedProduct] =
    useState<SocialProductRefType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const displayName = useMemo(() => displayNameOf(user ?? {}), [user]);

  // Đồng bộ profile + gợi ý theo dõi mỗi khi đăng nhập
  useEffect(() => {
    if (!isSignedIn || !user) {
      setSuggestions([]);
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        await socialFetch("/profiles/me", {
          method: "PUT",
          body: JSON.stringify({
            name: displayName,
            username: user.username,
            image: user.imageUrl ?? "",
          }),
        });

        const res = await socialFetch("/profiles/suggested");
        const data = (await res.json()) as SocialProfileType[];

        if (!cancelled) setSuggestions(data);
      } catch (syncError) {
        console.log("SYNC SOCIAL PROFILE ERROR:", syncError);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isSignedIn, user, displayName]);

  // Nạp bảng tin theo tab
  const loadFeed = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ limit: "30" });

      if (scope === "following") {
        params.set("scope", "following");
      }

      const res = await socialFetch(`/posts?${params.toString()}`);
      setPosts((await res.json()) as SocialPostType[]);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Không thể tải bảng tin!",
      );
    } finally {
      setIsLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  // Sản phẩm đang chờ chia sẻ từ trang chi tiết (/social?product=<id>)
  useEffect(() => {
    if (!sharedProductId) {
      setSharedProduct(null);
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        const res = await fetch(
          `${productApi}/products/${sharedProductId}`,
          { cache: "no-store" },
        );

        if (!res.ok) return;

        const data = (await res.json()) as ProductResponse;
        const product = data.product;

        if (!product || cancelled) return;

        const image = Object.values(product.images ?? {})[0] ?? "";

        setSharedProduct({
          id: product.id,
          name: product.name,
          price: Number(product.price) || 0,
          image,
        });
      } catch (fetchError) {
        console.log("LOAD SHARED PRODUCT ERROR:", fetchError);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sharedProductId]);

  useSocialSocket({
    enabled: isSignedIn,
    onNotification: (notification) => toast.info(notification.message),
  });

  const handlePostCreated = (post: SocialPostType) => {
    setPosts((prev) => [post, ...prev]);
  };

  const handlePostChanged = (updated: SocialPostType) => {
    setPosts((prev) =>
      prev.map((item) => (item._id === updated._id ? updated : item)),
    );
  };

  const handlePostDeleted = (postId: string) => {
    setPosts((prev) => prev.filter((item) => item._id !== postId));
  };

  const handleFollow = async (profile: SocialProfileType) => {
    try {
      await socialFetch(`/profiles/${profile.userId}/follow`, {
        method: "POST",
      });

      setSuggestions((prev) =>
        prev.filter((item) => item.userId !== profile.userId),
      );
    } catch (followError) {
      toast.error(
        followError instanceof Error
          ? followError.message
          : "Không thể theo dõi người này!",
      );
    }
  };

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="flex min-w-0 flex-col gap-4">
        <div>
          <h1 className="text-xl font-semibold">Cộng đồng M. Store</h1>
          <p className="text-sm text-gray-500">
            Chia sẻ cảm nhận, sản phẩm yêu thích và kết nối với người mua khác.
          </p>
        </div>

        {isSignedIn && (
          <Composer
            initialProduct={sharedProduct}
            onCreated={handlePostCreated}
            onClearProduct={() => setSharedProduct(null)}
          />
        )}

        <div className="flex items-center gap-2 border-b border-gray-200">
          <button
            type="button"
            onClick={() => setScope("all")}
            className={`px-3 py-2 text-sm font-medium ${
              scope === "all"
                ? "border-b-2 border-gray-800 text-gray-900"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            Bảng tin
          </button>
          <button
            type="button"
            onClick={() => setScope("following")}
            className={`px-3 py-2 text-sm font-medium ${
              scope === "following"
                ? "border-b-2 border-gray-800 text-gray-900"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            Đang theo dõi
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-10">
            <LoaderCircle className="h-6 w-6 animate-spin text-gray-400" />
          </div>
        ) : posts.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-gray-200 p-10 text-center">
            <Sparkles className="h-6 w-6 text-gray-400" />
            <p className="text-sm font-medium text-gray-700">
              {scope === "following"
                ? "Chưa có bài viết từ người bạn theo dõi"
                : "Chưa có bài viết nào"}
            </p>
            <p className="text-xs text-gray-500">
              {scope === "following"
                ? "Theo dõi thêm người ở cột bên cạnh hoặc đổi sang Bảng tin."
                : "Hãy là người đầu tiên chia sẻ cảm nhận về sản phẩm!"}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {posts.map((post) => (
              <PostCard
                key={post._id}
                post={post}
                onPostChanged={handlePostChanged}
                onDeleted={handlePostDeleted}
              />
            ))}
          </div>
        )}
      </div>

      {/* SIDEBAR */}
      <aside className="hidden flex-col gap-3 lg:flex">
        <div className="rounded-lg border border-gray-200 p-4">
          <h2 className="mb-3 text-sm font-semibold">Gợi ý theo dõi</h2>

          {!isLoaded ? (
            <LoaderCircle className="h-4 w-4 animate-spin text-gray-400" />
          ) : !isSignedIn ? (
            <p className="text-xs text-gray-500">
              Đăng nhập để nhận gợi ý kết nối.
            </p>
          ) : suggestions.length === 0 ? (
            <p className="text-xs text-gray-500">
              Bạn đã theo dõi tất cả mọi người trong cộng đồng.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {suggestions.map((profile) => (
                <li key={profile.userId} className="flex items-center gap-2">
                  <Link href={`/social/u/${profile.userId}`}>
                    <Avatar
                      name={profile.name}
                      image={profile.image}
                      size={32}
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/social/u/${profile.userId}`}
                      className="block truncate text-xs font-medium hover:underline"
                    >
                      {profile.name}
                    </Link>
                    <p className="text-[11px] text-gray-500">
                      {profile.followerCount} người theo dõi
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Theo dõi ${profile.name}`}
                    onClick={() => handleFollow(profile)}
                    className="rounded-md border border-gray-300 p-1.5 text-gray-700 hover:bg-gray-50"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-gray-200 p-4 text-xs text-gray-500">
          <p className="mb-1 font-semibold text-gray-700">
            Mẹo chia sẻ sản phẩm
          </p>
          <p>
            Mở trang một sản phẩm và bấm{" "}
            <span className="font-medium text-gray-700">
              Chia sẻ lên cộng đồng
            </span>{" "}
            để đăng kèm ảnh, giá và đường dẫn mua hàng.
          </p>
        </div>
      </aside>
    </div>
  );
};

export default SocialFeed;
