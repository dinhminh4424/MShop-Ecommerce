import mongoose, { HydratedDocument, InferSchemaType, model } from "mongoose";
const { Schema } = mongoose;

/**
 * Ảnh chụp sản phẩm tại thời điểm chia sẻ: giữ lại tên/giá để bài viết
 * vẫn hiển thị đúng kể cả khi sản phẩm bị sửa hoặc xoá sau đó.
 */
const PostProductSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    price: { type: Number, default: 0 },
    image: { type: String, default: "" },
  },
  { _id: false },
);

const PostSchema = new Schema(
  {
    authorId: {
      type: String,
      required: true,
      index: true,
    },
    authorName: {
      type: String,
      required: true,
    },
    authorImage: {
      type: String,
      default: "",
    },
    content: {
      type: String,
      default: "",
      maxlength: 2000,
    },
    image: {
      type: String,
      default: "",
    },
    product: {
      type: PostProductSchema,
      default: null,
    },
    likeCount: {
      type: Number,
      default: 0,
    },
    commentCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

// Feed luôn sắp xếp mới nhất trước
PostSchema.index({ createdAt: -1 });

export type PostSchemaType = InferSchemaType<typeof PostSchema>;
export type PostDocument = HydratedDocument<PostSchemaType>;

export const Post = model<PostSchemaType>("Post", PostSchema);
