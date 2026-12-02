import mongoose, { HydratedDocument, InferSchemaType, model } from "mongoose";
const { Schema } = mongoose;

/** Mỗi user chỉ like một bài đúng một lần (unique compound). */
const PostLikeSchema = new Schema(
  {
    postId: {
      type: String,
      required: true,
      index: true,
    },
    userId: {
      type: String,
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

PostLikeSchema.index({ postId: 1, userId: 1 }, { unique: true });

export type PostLikeSchemaType = InferSchemaType<typeof PostLikeSchema>;
export type PostLikeDocument = HydratedDocument<PostLikeSchemaType>;

export const PostLike = model<PostLikeSchemaType>("PostLike", PostLikeSchema);
