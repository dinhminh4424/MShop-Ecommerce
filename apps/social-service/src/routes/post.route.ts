import { Follow, Post, PostComment, PostLike, Profile } from "@repo/social-db";
import type { SocialProductRefType } from "@repo/types";
import type { FastifyInstance } from "fastify";
import { optionalUser, requireUser } from "../utils/auth.js";
import { emitNotification } from "../utils/broadcast.js";
import { toCommentDTO, toPostDTO } from "../utils/dto.js";
import { ensureProfile } from "../utils/profile.js";
import { UPLOAD_PREFIX } from "../utils/uploads.js";

const DEFAULT_FEED_LIMIT = 20;
const MAX_FEED_LIMIT = 50;
const MAX_CONTENT_LENGTH = 2000;
const MAX_COMMENT_LENGTH = 1000;

type FeedQuery = {
  scope?: string;
  authorId?: string;
  limit?: string;
  /** Lấy các bài cũ hơn thời điểm này (phân trang theo createdAt) */
  before?: string;
};

type IdParams = { id: string };

const normalizeProduct = (value: unknown): SocialProductRefType | null => {
  if (!value || typeof value !== "object") return null;

  const input = value as Partial<SocialProductRefType>;
  const id = typeof input.id === "string" ? input.id.trim().slice(0, 100) : "";
  const name =
    typeof input.name === "string" ? input.name.trim().slice(0, 120) : "";

  if (!id || !name) return null;

  return {
    id,
    name,
    price: Number(input.price) || 0,
    image: typeof input.image === "string" ? input.image.slice(0, 500) : "",
  };
};

/** Chỉ nhận ảnh do social-service tự upload, tránh chèn URL lạ. */
const normalizeImage = (value: unknown) =>
  typeof value === "string" && value.startsWith(UPLOAD_PREFIX)
    ? value.slice(0, 500)
    : "";

export const postRoute = async (fastify: FastifyInstance) => {
  // Feed: `scope=following` chỉ lấy bài của người mình theo dõi + của mình
  fastify.get(
    "/posts",
    { preHandler: optionalUser },
    async (request, reply) => {
      const query = request.query as FeedQuery;
      const viewerId = request.userId ?? null;

      const limit = Math.min(
        Math.max(Number(query.limit) || DEFAULT_FEED_LIMIT, 1),
        MAX_FEED_LIMIT,
      );

      const filter: Record<string, unknown> = {};

      if (query.authorId) {
        filter.authorId = query.authorId;
      }

      if (query.scope === "following") {
        if (!viewerId) {
          return reply
            .status(401)
            .send({ message: "Bạn cần đăng nhập để xem bảng tin này!" });
        }

        const follows = await Follow.find({ followerId: viewerId })
          .select("followingId")
          .lean();

        filter.authorId = {
          $in: [viewerId, ...follows.map((item) => item.followingId)],
        };
      }

      const before = query.before ? new Date(query.before) : null;

      if (before && !Number.isNaN(before.getTime())) {
        filter.createdAt = { $lt: before };
      }

      const posts = await Post.find(filter)
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

      const postIds = posts.map((post) => post._id.toString());

      const likes = viewerId
        ? await PostLike.find({
            userId: viewerId,
            postId: { $in: postIds },
          })
            .select("postId")
            .lean()
        : [];

      const likedIds = new Set(likes.map((like) => like.postId));

      return reply.send(
        posts.map((post) =>
          toPostDTO(post, viewerId, likedIds.has(post._id.toString())),
        ),
      );
    },
  );

  // Đăng bài: text, ảnh hoặc chia sẻ sản phẩm (ít nhất một)
  fastify.post(
    "/posts",
    { preHandler: requireUser },
    async (request, reply) => {
      const body = (request.body ?? {}) as {
        content?: unknown;
        image?: unknown;
        product?: unknown;
      };

      const content =
        typeof body.content === "string"
          ? body.content.trim().slice(0, MAX_CONTENT_LENGTH)
          : "";
      const image = normalizeImage(body.image);
      const product = normalizeProduct(body.product);

      if (!content && !image && !product) {
        return reply.status(400).send({
          message: "Bài viết cần nội dung, ảnh hoặc sản phẩm chia sẻ!",
        });
      }

      const author = await ensureProfile(request);

      const post = await Post.create({
        authorId: author.userId,
        authorName: author.name,
        authorImage: author.image,
        content,
        image,
        product,
      });

      await Profile.updateOne(
        { userId: author.userId },
        { $inc: { postCount: 1 } },
      );

      return reply.status(201).send(toPostDTO(post, author.userId));
    },
  );

  // Xoá bài của chính mình kèm like/comment liên quan
  fastify.delete(
    "/posts/:id",
    { preHandler: requireUser },
    async (request, reply) => {
      const { id } = request.params as IdParams;
      const post = await Post.findById(id);

      if (!post) {
        return reply.status(404).send({ message: "Không tìm thấy bài viết!" });
      }

      if (post.authorId !== request.userId) {
        return reply
          .status(403)
          .send({ message: "Bạn chỉ có thể xoá bài viết của mình!" });
      }

      await Promise.all([
        PostLike.deleteMany({ postId: id }),
        PostComment.deleteMany({ postId: id }),
        post.deleteOne(),
        Profile.updateOne(
          { userId: post.authorId, postCount: { $gt: 0 } },
          { $inc: { postCount: -1 } },
        ),
      ]);

      return reply.send({ deleted: true });
    },
  );

  // Like / bỏ like
  fastify.post(
    "/posts/:id/like",
    { preHandler: requireUser },
    async (request, reply) => {
      const { id } = request.params as IdParams;
      const post = await Post.findById(id);

      if (!post) {
        return reply.status(404).send({ message: "Không tìm thấy bài viết!" });
      }

      const existing = await PostLike.findOne({
        postId: id,
        userId: request.userId,
      });

      if (!existing) {
        try {
          await PostLike.create({ postId: id, userId: request.userId });
          await Post.updateOne({ _id: id }, { $inc: { likeCount: 1 } });

          if (post.authorId !== request.userId) {
            const actor = await ensureProfile(request);

            emitNotification(post.authorId, {
              type: "like",
              actorId: actor.userId,
              actorName: actor.name,
              actorImage: actor.image,
              message: `${actor.name} đã thích bài viết của bạn`,
              postId: id,
              createdAt: new Date().toISOString(),
            });
          }
        } catch (error) {
          if ((error as { code?: number }).code !== 11000) {
            throw error;
          }
        }
      }

      return reply.send({
        liked: true,
        likeCount: Math.max((post.likeCount ?? 0) + 1, 0),
      });
    },
  );

  fastify.delete(
    "/posts/:id/like",
    { preHandler: requireUser },
    async (request, reply) => {
      const { id } = request.params as IdParams;
      const post = await Post.findById(id);

      if (!post) {
        return reply.status(404).send({ message: "Không tìm thấy bài viết!" });
      }

      const existing = await PostLike.findOneAndDelete({
        postId: id,
        userId: request.userId,
      });

      if (existing) {
        await Post.updateOne(
          { _id: id, likeCount: { $gt: 0 } },
          { $inc: { likeCount: -1 } },
        );
      }

      return reply.send({
        liked: false,
        likeCount: Math.max((post.likeCount ?? 0) - (existing ? 1 : 0), 0),
      });
    },
  );

  // Bình luận của một bài (cũ nhất trước)
  fastify.get(
    "/posts/:id/comments",
    { preHandler: optionalUser },
    async (request, reply) => {
      const { id } = request.params as IdParams;

      const post = await Post.exists({ _id: id });

      if (!post) {
        return reply.status(404).send({ message: "Không tìm thấy bài viết!" });
      }

      const comments = await PostComment.find({ postId: id })
        .sort({ createdAt: 1 })
        .limit(200)
        .lean();

      return reply.send(
        comments.map((comment) =>
          toCommentDTO(comment, request.userId ?? null),
        ),
      );
    },
  );

  fastify.post(
    "/posts/:id/comments",
    { preHandler: requireUser },
    async (request, reply) => {
      const { id } = request.params as IdParams;
      const body = (request.body ?? {}) as { content?: unknown };

      const content =
        typeof body.content === "string"
          ? body.content.trim().slice(0, MAX_COMMENT_LENGTH)
          : "";

      if (!content) {
        return reply
          .status(400)
          .send({ message: "Nội dung bình luận không được để trống!" });
      }

      const post = await Post.findById(id);

      if (!post) {
        return reply.status(404).send({ message: "Không tìm thấy bài viết!" });
      }

      const author = await ensureProfile(request);

      const comment = await PostComment.create({
        postId: id,
        authorId: author.userId,
        authorName: author.name,
        authorImage: author.image,
        content,
      });

      await Post.updateOne({ _id: id }, { $inc: { commentCount: 1 } });

      if (post.authorId !== author.userId) {
        emitNotification(post.authorId, {
          type: "comment",
          actorId: author.userId,
          actorName: author.name,
          actorImage: author.image,
          message: `${author.name} đã bình luận bài viết của bạn: "${content.slice(0, 60)}"`,
          postId: id,
          createdAt: new Date().toISOString(),
        });
      }

      return reply.status(201).send(toCommentDTO(comment, author.userId));
    },
  );

  // Tác giả bình luận hoặc chủ bài viết đều được xoá bình luận
  fastify.delete(
    "/comments/:id",
    { preHandler: requireUser },
    async (request, reply) => {
      const { id } = request.params as IdParams;
      const comment = await PostComment.findById(id);

      if (!comment) {
        return reply.status(404).send({ message: "Không tìm thấy bình luận!" });
      }

      const post = await Post.findById(comment.postId);
      const canDelete =
        comment.authorId === request.userId ||
        post?.authorId === request.userId;

      if (!canDelete) {
        return reply
          .status(403)
          .send({ message: "Bạn không có quyền xoá bình luận này!" });
      }

      await comment.deleteOne();
      await Post.updateOne(
        { _id: comment.postId, commentCount: { $gt: 0 } },
        { $inc: { commentCount: -1 } },
      );

      return reply.send({ deleted: true });
    },
  );
};
