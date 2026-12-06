"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { displayNameOf, socialFetch } from "@/lib/social-client";
import type {
  DmThreadType,
  SocialPostType,
  SocialProfileType,
} from "@repo/types";
import {
  LoaderCircle,
  MessageCircle,
  Pencil,
  UserCheck,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";

import Avatar from "./Avatar";
import Composer from "./Composer";
import FollowListModal, { type FollowListMode } from "./FollowListModal";
import PostCard from "./PostCard";

/** Số bài viết mỗi lần tải trong hồ sơ */
const POSTS_PAGE_SIZE = 10;

const SocialProfileView = ({ userId }: { userId: string }) => {
  const { isLoaded, isSignedIn, user } = useAuth();
  const router = useRouter();

  const [profile, setProfile] = useState<SocialProfileType | null>(null);
  const [posts, setPosts] = useState<SocialPostType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMorePosts, setHasMorePosts] = useState(false);
  const [isFollowingBusy, setIsFollowingBusy] = useState(false);
  const [isOpeningThread, setIsOpeningThread] = useState(false);
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [isSavingBio, setIsSavingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState("");
  const [followListMode, setFollowListMode] = useState<FollowListMode | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  const isMe = user?.id === userId;

  // Hồ sơ của chính mình phải được đồng bộ trước khi xem
  useEffect(() => {
    if (!isSignedIn || !user || !isMe) return;

    void socialFetch("/profiles/me", {
      method: "PUT",
      body: JSON.stringify({
        name: displayNameOf(user),
        username: user.username,
        image: user.imageUrl ?? "",
      }),
    }).catch(() => {
      // Đồng bộ nền thất bại không chặn việc xem hồ sơ
    });
  }, [isSignedIn, user, isMe]);

  const loadProfile = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setError(null);

      try {
        const [profileRes, postsRes] = await Promise.all([
          socialFetch(`/profiles/${userId}`, { signal }),
          // Lấy dư một bài để biết còn trang kế tiếp hay không
          socialFetch(
            `/posts?authorId=${encodeURIComponent(userId)}&limit=${POSTS_PAGE_SIZE + 1}`,
            { signal },
          ),
        ]);

        const data = (await profileRes.json()) as SocialProfileType;
        const postData = (await postsRes.json()) as SocialPostType[];

        if (signal?.aborted) return;

        setProfile(data);
        setBioDraft(data.bio);
        setPosts(postData.slice(0, POSTS_PAGE_SIZE));
        setHasMorePosts(postData.length > POSTS_PAGE_SIZE);
      } catch (loadError) {
        // Request bị huỷ do đổi hồ sơ: bỏ qua, không hiển thị lỗi
        if (signal?.aborted) return;

        setError(
          loadError instanceof Error
            ? loadError.message
            : "Không thể tải hồ sơ này!",
        );
      } finally {
        if (!signal?.aborted) setIsLoading(false);
      }
    },
    [userId],
  );

  useEffect(() => {
    const controller = new AbortController();

    void loadProfile(controller.signal);

    return () => controller.abort();
  }, [loadProfile]);

  // Đổi hồ sơ thì luôn thoát chế độ sửa để không lưu nhầm nội dung cũ
  useEffect(() => {
    setIsEditingBio(false);
  }, [userId]);

  // Chỉ làm mới hồ sơ (không tải lại bài viết) sau khi follow/unfollow
  const refreshProfile = useCallback(async () => {
    try {
      const res = await socialFetch(`/profiles/${userId}`);

      setProfile((await res.json()) as SocialProfileType);
    } catch {
      // Bỏ qua: số đếm sẽ đúng ở lần tải hồ sơ kế tiếp
    }
  }, [userId]);

  const closeFollowList = useCallback(() => setFollowListMode(null), []);

  const toggleFollow = async () => {
    if (!isLoaded || !profile || isFollowingBusy) return;

    if (!isSignedIn) {
      router.push("/sign-in");
      return;
    }

    setIsFollowingBusy(true);

    try {
      const res = await socialFetch(`/profiles/${profile.userId}/follow`, {
        method: profile.isFollowing ? "DELETE" : "POST",
      });

      setProfile((await res.json()) as SocialProfileType);
    } catch (followError) {
      toast.error(
        followError instanceof Error
          ? followError.message
          : "Không thể thực hiện, vui lòng thử lại!",
      );
    } finally {
      setIsFollowingBusy(false);
    }
  };

  const openConversation = async () => {
    if (!isLoaded || !profile || isOpeningThread) return;

    if (!isSignedIn) {
      router.push("/sign-in");
      return;
    }

    setIsOpeningThread(true);

    try {
      const res = await socialFetch("/dm/threads", {
        method: "POST",
        body: JSON.stringify({ userId: profile.userId }),
      });

      const thread = (await res.json()) as DmThreadType;

      router.push(`/social/messages?thread=${thread._id}`);
    } catch (messageError) {
      toast.error(
        messageError instanceof Error
          ? messageError.message
          : "Không thể mở hội thoại!",
      );
    } finally {
      setIsOpeningThread(false);
    }
  };

  const saveBio = async () => {
    if (!profile || isSavingBio) return;

    const nextBio = bioDraft.trim();

    if (nextBio === profile.bio) {
      setIsEditingBio(false);
      return;
    }

    setIsSavingBio(true);

    try {
      const res = await socialFetch("/profiles/me", {
        method: "PUT",
        body: JSON.stringify({ bio: bioDraft }),
      });

      setProfile((await res.json()) as SocialProfileType);
      setIsEditingBio(false);
      toast.success("Đã cập nhật giới thiệu");
    } catch (bioError) {
      toast.error(
        bioError instanceof Error
          ? bioError.message
          : "Không thể cập nhật giới thiệu!",
      );
    } finally {
      setIsSavingBio(false);
    }
  };

  const loadMorePosts = async () => {
    const lastPost = posts[posts.length - 1];

    if (!lastPost || isLoadingMore || !hasMorePosts) return;

    setIsLoadingMore(true);

    try {
      const res = await socialFetch(
        `/posts?authorId=${encodeURIComponent(userId)}&limit=${POSTS_PAGE_SIZE + 1}&before=${encodeURIComponent(lastPost.createdAt)}`,
      );
      const data = (await res.json()) as SocialPostType[];
      const nextPage = data.slice(0, POSTS_PAGE_SIZE);

      setPosts((prev) => {
        const seen = new Set(prev.map((item) => item._id));

        return [...prev, ...nextPage.filter((item) => !seen.has(item._id))];
      });
      setHasMorePosts(data.length > POSTS_PAGE_SIZE);
    } catch (loadMoreError) {
      toast.error(
        loadMoreError instanceof Error
          ? loadMoreError.message
          : "Không thể tải thêm bài viết!",
      );
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handlePostCreated = (post: SocialPostType) => {
    setPosts((prev) => [post, ...prev]);
    setProfile((prev) =>
      prev ? { ...prev, postCount: prev.postCount + 1 } : prev,
    );
  };

  const handlePostChanged = (updated: SocialPostType) => {
    setPosts((prev) =>
      prev.map((item) => (item._id === updated._id ? updated : item)),
    );
  };

  const handlePostDeleted = (postId: string) => {
    setPosts((prev) => prev.filter((item) => item._id !== postId));
    setProfile((prev) =>
      prev ? { ...prev, postCount: Math.max(prev.postCount - 1, 0) } : prev,
    );
  };

  if (isLoading) {
    return (
      <div className="mt-10 flex justify-center">
        <LoaderCircle className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mt-10 flex flex-col items-center gap-3 rounded-lg border border-dashed border-gray-200 p-10 text-center">
        <p className="text-sm font-medium text-gray-700">
          {error ?? "Không tìm thấy người dùng này"}
        </p>
        <Link href="/social" className="text-sm underline">
          Quay lại cộng đồng
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-8 flex flex-col gap-6">
      <div className="flex flex-col gap-4 rounded-lg border border-gray-200 p-5 sm:flex-row sm:items-start">
        <Avatar name={profile.name} image={profile.image} size={88} />

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold">{profile.name}</h1>
            {profile.username && (
              <span className="text-sm text-gray-500">@{profile.username}</span>
            )}
          </div>

          <div className="flex items-center gap-4 text-sm text-gray-600">
            <span>
              <strong className="text-gray-900">{profile.postCount}</strong> bài
              viết
            </span>
            <button
              type="button"
              onClick={() => setFollowListMode("followers")}
              className="hover:text-gray-900 hover:underline"
            >
              <strong className="text-gray-900">{profile.followerCount}</strong>{" "}
              người theo dõi
            </button>
            <button
              type="button"
              onClick={() => setFollowListMode("following")}
              className="hover:text-gray-900 hover:underline"
            >
              <strong className="text-gray-900">
                {profile.followingCount}
              </strong>{" "}
              đang theo dõi
            </button>
          </div>

          {isEditingBio ? (
            <div className="flex flex-col gap-2">
              <textarea
                value={bioDraft}
                onChange={(event) => setBioDraft(event.target.value)}
                rows={3}
                maxLength={200}
                placeholder="Giới thiệu ngắn về bạn..."
                className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gray-400"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={saveBio}
                  disabled={isSavingBio}
                  className="rounded-md bg-gray-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-900 disabled:opacity-50"
                >
                  {isSavingBio ? "Đang lưu..." : "Lưu"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingBio(false)}
                  disabled={isSavingBio}
                  className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Huỷ
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-600">
              {profile.bio || "Chưa có giới thiệu."}
            </p>
          )}

          <div className="mt-1 flex flex-wrap items-center gap-2">
            {profile.isMe ? (
              <button
                type="button"
                onClick={() => setIsEditingBio(true)}
                className="flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
              >
                <Pencil className="h-3.5 w-3.5" />
                Sửa giới thiệu
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={toggleFollow}
                  disabled={isFollowingBusy || !isLoaded}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${
                    profile.isFollowing
                      ? "border border-gray-300 text-gray-700 hover:bg-gray-50"
                      : "bg-gray-800 text-white hover:bg-gray-900"
                  }`}
                >
                  {profile.isFollowing ? (
                    <UserCheck className="h-3.5 w-3.5" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5" />
                  )}
                  {profile.isFollowing ? "Đang theo dõi" : "Theo dõi"}
                </button>
                <button
                  type="button"
                  onClick={openConversation}
                  disabled={isOpeningThread || !isLoaded}
                  className="flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Nhắn tin
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {isLoaded && profile.isMe && (
        <Composer
          onCreated={handlePostCreated}
          placeholder={`Chia sẻ điều gì đó, ${profile.name}!`}
        />
      )}

      {posts.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-200 p-10 text-center text-sm text-gray-500">
          {profile.isMe
            ? "Bạn chưa có bài viết nào."
            : "Người này chưa có bài viết nào."}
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

          {hasMorePosts && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={loadMorePosts}
                disabled={isLoadingMore}
                className="flex items-center gap-2 rounded-md border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                {isLoadingMore && (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                )}
                {isLoadingMore ? "Đang tải..." : "Tải thêm bài viết"}
              </button>
            </div>
          )}
        </div>
      )}

      {followListMode && (
        <FollowListModal
          userId={profile.userId}
          mode={followListMode}
          onClose={closeFollowList}
          onFollowChanged={refreshProfile}
        />
      )}
    </div>
  );
};

export default SocialProfileView;
