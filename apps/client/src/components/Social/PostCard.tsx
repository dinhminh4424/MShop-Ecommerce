"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import type { SocialCommentType, SocialPostType } from "@repo/types";
import { Heart, LoaderCircle, MessageCircle, Send, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import Avatar from "./Avatar";
import {
  formatSocialTime,
  resolveSocialMedia,
  socialFetch,
} from "@/lib/social-client";

type PostCardProps = {
  post: SocialPostType;
  onPostChanged: (post: SocialPostType) => void;
  onDeleted: (postId: string) => void;
};

const PostCard = ({ post, onPostChanged, onDeleted }: PostCardProps) => {
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const [isLiking, setIsLiking] = useState(false);
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [comments, setComments] = useState<SocialCommentType[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [isSendingComment, setIsSendingComment] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Chặn thao tác khi auth chưa sẵn sàng, chuyển hướng khi chưa đăng nhập. */
  const ensureSignedIn = () => {
    if (!isLoaded) return false;

    if (!isSignedIn) {
      router.push("/sign-in");
      return false;
    }

    return true;
  };

  const toggleLike = async () => {
    if (isLiking || !ensureSignedIn()) return;

    setIsLiking(true);
    setError(null);

    try {
      const res = await socialFetch(`/posts/${post._id}/like`, {
        method: post.likedByMe ? "DELETE" : "POST",
      });
      const data = (await res.json()) as { liked: boolean; likeCount: number };

      onPostChanged({
        ...post,
        likedByMe: data.liked,
        likeCount: data.likeCount,
      });
    } catch (likeError) {
      setError(
        likeError instanceof Error
          ? likeError.message
          : "Không thể thực hiện, vui lòng thử lại!",
      );
    } finally {
      setIsLiking(false);
    }
  };

  const loadComments = async () => {
    setIsLoadingComments(true);
    setError(null);

    try {
      const res = await socialFetch(`/posts/${post._id}/comments`);
      setComments((await res.json()) as SocialCommentType[]);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Không thể tải bình luận!",
      );
    } finally {
      setIsLoadingComments(false);
    }
  };

  const toggleComments = () => {
    const next = !isCommentsOpen;

    setIsCommentsOpen(next);

    if (next && comments.length === 0) {
      void loadComments();
    }
  };

  const handleSendComment = async (event: FormEvent) => {
    event.preventDefault();

    if (!ensureSignedIn()) return;

    const content = commentText.trim();

    if (!content || isSendingComment) return;

    setIsSendingComment(true);
    setError(null);

    try {
      const res = await socialFetch(`/posts/${post._id}/comments`, {
        method: "POST",
        body: JSON.stringify({ content }),
      });
      const comment = (await res.json()) as SocialCommentType;

      setComments((prev) => [...prev, comment]);
      setCommentText("");
      onPostChanged({ ...post, commentCount: post.commentCount + 1 });
    } catch (sendError) {
      setError(
        sendError instanceof Error
          ? sendError.message
          : "Không thể gửi bình luận!",
      );
    } finally {
      setIsSendingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await socialFetch(`/comments/${commentId}`, { method: "DELETE" });
      setComments((prev) => prev.filter((item) => item._id !== commentId));
      onPostChanged({
        ...post,
        commentCount: Math.max(post.commentCount - 1, 0),
      });
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Không thể xoá bình luận!",
      );
    }
  };

  const handleDeletePost = async () => {
    if (!window.confirm("Bạn chắc chắn muốn xoá bài viết này?")) return;

    try {
      await socialFetch(`/posts/${post._id}`, { method: "DELETE" });
      onDeleted(post._id);
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Không thể xoá bài viết!",
      );
    }
  };

  return (
    <article className="flex flex-col gap-3 rounded-lg border border-gray-200 p-4">
      {/* HEADER */}
      <div className="flex items-start gap-3">
        <Link href={`/social/u/${post.authorId}`}>
          <Avatar name={post.authorName} image={post.authorImage} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link
            href={`/social/u/${post.authorId}`}
            className="text-sm font-medium hover:underline"
          >
            {post.authorName}
          </Link>
          <p className="text-xs text-gray-500">
            {formatSocialTime(post.createdAt)}
          </p>
        </div>
        {post.isMine && (
          <button
            type="button"
            aria-label="Xoá bài viết"
            onClick={handleDeletePost}
            className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* BODY */}
      {post.content && (
        <p className="whitespace-pre-wrap break-words text-sm text-gray-800">
          {post.content}
        </p>
      )}

      {post.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={resolveSocialMedia(post.image)}
          alt="Ảnh bài viết"
          className="max-h-[520px] w-full rounded-md object-contain bg-gray-50"
        />
      )}

      {post.product && (
        <Link
          href={`/products/${post.product.id}`}
          className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 p-2 transition-colors hover:border-gray-300"
        >
          {post.product.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.product.image}
              alt={post.product.name}
              className="h-16 w-16 rounded-md object-cover"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs text-gray-500">Sản phẩm được chia sẻ</p>
            <p className="truncate text-sm font-medium">{post.product.name}</p>
            <p className="text-sm font-semibold text-gray-700">
              ${post.product.price.toFixed(2)}
            </p>
          </div>
        </Link>
      )}

      {/* ACTIONS */}
      <div className="flex items-center gap-4 border-t border-gray-100 pt-3 text-sm text-gray-600">
        <button
          type="button"
          onClick={toggleLike}
          disabled={isLiking || !isLoaded}
          className={`flex items-center gap-1.5 hover:text-red-600 ${
            post.likedByMe ? "text-red-600" : ""
          }`}
        >
          <Heart
            className={`h-4 w-4 ${post.likedByMe ? "fill-red-600" : ""}`}
          />
          {post.likeCount}
        </button>
        <button
          type="button"
          onClick={toggleComments}
          className="flex items-center gap-1.5 hover:text-gray-900"
        >
          <MessageCircle className="h-4 w-4" />
          {post.commentCount}
        </button>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      {/* COMMENTS */}
      {isCommentsOpen && (
        <div className="flex flex-col gap-3 border-t border-gray-100 pt-3">
          {isLoadingComments ? (
            <div className="flex justify-center py-2">
              <LoaderCircle className="h-4 w-4 animate-spin text-gray-400" />
            </div>
          ) : comments.length === 0 ? (
            <p className="text-xs text-gray-500">
              Chưa có bình luận nào. Hãy là người đầu tiên!
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {comments.map((comment) => (
                <li key={comment._id} className="flex items-start gap-2">
                  <Avatar
                    name={comment.authorName}
                    image={comment.authorImage}
                    size={28}
                  />
                  <div className="min-w-0 flex-1 rounded-lg bg-gray-50 px-3 py-1.5">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/social/u/${comment.authorId}`}
                        className="text-xs font-medium hover:underline"
                      >
                        {comment.authorName}
                      </Link>
                      <span className="text-[10px] text-gray-400">
                        {formatSocialTime(comment.createdAt)}
                      </span>
                      {comment.isMine && (
                        <button
                          type="button"
                          aria-label="Xoá bình luận"
                          onClick={() => handleDeleteComment(comment._id)}
                          className="ml-auto text-gray-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap break-words text-sm text-gray-700">
                      {comment.content}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <form
            onSubmit={handleSendComment}
            className="flex items-center gap-2"
          >
            <input
              value={commentText}
              onChange={(event) => setCommentText(event.target.value)}
              placeholder="Viết bình luận..."
              maxLength={1000}
              className="flex-1 rounded-lg border border-gray-200 px-3 py-1.5 text-sm outline-none focus:border-gray-400"
            />
            <button
              type="submit"
              aria-label="Gửi bình luận"
              disabled={!commentText.trim() || isSendingComment}
              className="rounded-lg bg-gray-800 p-2 text-white hover:bg-gray-900 disabled:opacity-50"
            >
              {isSendingComment ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </form>
        </div>
      )}
    </article>
  );
};

export default PostCard;
