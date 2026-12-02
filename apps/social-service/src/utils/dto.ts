import type {
  DmMessageType,
  DmThreadType,
  SocialCommentType,
  SocialPostType,
  SocialProfileType,
} from "@repo/types";

type IdLike = { toString(): string };

type ProfileLike = {
  userId: string;
  name: string;
  username?: string | null;
  image?: string | null;
  bio?: string | null;
  followerCount?: number | null;
  followingCount?: number | null;
  postCount?: number | null;
};

type ProductLike = {
  id: string;
  name: string;
  price?: number | null;
  image?: string | null;
};

type PostLike = {
  _id: IdLike;
  authorId: string;
  authorName: string;
  authorImage?: string | null;
  content?: string | null;
  image?: string | null;
  product?: ProductLike | null;
  likeCount?: number | null;
  commentCount?: number | null;
  createdAt?: Date;
};

type CommentLike = {
  _id: IdLike;
  postId: IdLike;
  authorId: string;
  authorName: string;
  authorImage?: string | null;
  content: string;
  createdAt?: Date;
};

type ThreadLike = {
  _id: IdLike;
  participants: {
    userId: string;
    name: string;
    image?: string | null;
  }[];
  lastMessage?: string | null;
  lastMessageAt?: Date | null;
  lastSenderId?: string | null;
  unread?: Map<string, number> | null;
  createdAt?: Date;
};

type MessageLike = {
  _id: IdLike;
  threadId: string;
  senderId: string;
  senderName: string;
  senderImage?: string | null;
  content: string;
  createdAt?: Date;
};

const iso = (value?: Date | null) => (value ?? new Date()).toISOString();

export const toProfileDTO = (
  profile: ProfileLike,
  viewerId: string | null,
  isFollowing = false,
): SocialProfileType => ({
  userId: profile.userId,
  name: profile.name,
  username: profile.username ?? "",
  image: profile.image ?? "",
  bio: profile.bio ?? "",
  followerCount: profile.followerCount ?? 0,
  followingCount: profile.followingCount ?? 0,
  postCount: profile.postCount ?? 0,
  isFollowing,
  isMe: Boolean(viewerId) && profile.userId === viewerId,
});

export const toPostDTO = (
  post: PostLike,
  viewerId: string | null,
  likedByMe = false,
): SocialPostType => ({
  _id: post._id.toString(),
  authorId: post.authorId,
  authorName: post.authorName,
  authorImage: post.authorImage ?? "",
  content: post.content ?? "",
  image: post.image ?? "",
  product: post.product
    ? {
        id: post.product.id,
        name: post.product.name,
        price: post.product.price ?? 0,
        image: post.product.image ?? "",
      }
    : null,
  likeCount: post.likeCount ?? 0,
  commentCount: post.commentCount ?? 0,
  likedByMe,
  isMine: Boolean(viewerId) && post.authorId === viewerId,
  createdAt: iso(post.createdAt),
});

export const toCommentDTO = (
  comment: CommentLike,
  viewerId: string | null,
): SocialCommentType => ({
  _id: comment._id.toString(),
  postId: comment.postId.toString(),
  authorId: comment.authorId,
  authorName: comment.authorName,
  authorImage: comment.authorImage ?? "",
  content: comment.content,
  isMine: Boolean(viewerId) && comment.authorId === viewerId,
  createdAt: iso(comment.createdAt),
});

export const toThreadDTO = (
  thread: ThreadLike,
  viewerId: string,
): DmThreadType => ({
  _id: thread._id.toString(),
  participants: thread.participants.map((participant) => ({
    userId: participant.userId,
    name: participant.name,
    image: participant.image ?? "",
  })),
  lastMessage: thread.lastMessage ?? "",
  lastMessageAt: iso(thread.lastMessageAt ?? thread.createdAt),
  lastSenderId: thread.lastSenderId ?? "",
  unread: thread.unread?.get(viewerId) ?? 0,
});

export const toMessageDTO = (message: MessageLike): DmMessageType => ({
  _id: message._id.toString(),
  threadId: message.threadId,
  senderId: message.senderId,
  senderName: message.senderName,
  senderImage: message.senderImage ?? "",
  content: message.content,
  createdAt: iso(message.createdAt),
});
