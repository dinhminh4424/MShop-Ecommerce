/**
 * ---------- Hồ sơ người dùng ----------
 */

export type SocialProfileType = {
  userId: string;
  name: string;
  username: string;
  image: string;
  bio: string;
  followerCount: number;
  followingCount: number;
  postCount: number;
  /** Người đang xem đã theo dõi hồ sơ này chưa */
  isFollowing: boolean;
  /** Hồ sơ của chính người đang xem */
  isMe: boolean;
};

export type SocialProfileInput = {
  name?: string;
  username?: string;
  image?: string;
  bio?: string;
};

/** Response phân trang của danh sách người theo dõi / đang theo dõi */
export type SocialFollowListType = {
  items: SocialProfileType[];
  /** Truyền lại qua query `cursor` để lấy trang kế tiếp, null khi hết */
  nextCursor: string | null;
};

/**
 * ---------- Bài viết ----------
 */

/** Ảnh chụp sản phẩm gắn kèm bài viết chia sẻ */
export type SocialProductRefType = {
  id: string;
  name: string;
  price: number;
  image: string;
};

export type SocialPostType = {
  _id: string;
  authorId: string;
  authorName: string;
  authorImage: string;
  content: string;
  image: string;
  product: SocialProductRefType | null;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  isMine: boolean;
  createdAt: string;
};

export type SocialCommentType = {
  _id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorImage: string;
  content: string;
  isMine: boolean;
  createdAt: string;
};

/** Response của POST /uploads trong social-service */
export type SocialUploadType = {
  /** Đường dẫn tương đối (/uploads/...) */
  url: string;
  name: string;
  size: number;
  mimeType: string;
};

/**
 * ---------- Tin nhắn riêng (DM) ----------
 */

export type DmParticipantType = {
  userId: string;
  name: string;
  image: string;
};

export type DmThreadType = {
  _id: string;
  participants: DmParticipantType[];
  lastMessage: string;
  lastMessageAt: string;
  lastSenderId: string;
  /** Số tin chưa đọc của người đang xem */
  unread: number;
};

export type DmMessageType = {
  _id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  senderImage: string;
  content: string;
  createdAt: string;
};

/**
 * ---------- Thông báo realtime (không lưu DB) ----------
 */

export type SocialNotificationType = {
  type: "like" | "comment" | "follow" | "dm";
  actorId: string;
  actorName: string;
  actorImage: string;
  /** Câu thông báo đã dựng sẵn để UI hiển thị trực tiếp */
  message: string;
  postId?: string;
  threadId?: string;
  createdAt: string;
};

/**
 * ---------- Socket ----------
 */

export type SocialJoinAck = {
  ok: boolean;
  error?: string;
};

/** Sự kiện client gửi lên social-service */
export type SocialClientEvents = {
  "social:dm-join": (
    threadId: string,
    ack?: (response: SocialJoinAck) => void,
  ) => void;
  "social:dm-leave": (threadId: string) => void;
};

/** Sự kiện social-service đẩy xuống client */
export type SocialServerEvents = {
  "social:dm-message": (message: DmMessageType) => void;
  "social:notification": (notification: SocialNotificationType) => void;
};
