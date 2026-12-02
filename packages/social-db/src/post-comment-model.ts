import mongoose, { HydratedDocument, InferSchemaType, model } from "mongoose";
const { Schema } = mongoose;

const PostCommentSchema = new Schema(
  {
    postId: {
      type: String,
      required: true,
      index: true,
    },
    authorId: {
      type: String,
      required: true,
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
      required: true,
      maxlength: 1000,
    },
  },
  {
    timestamps: true,
  },
);

export type PostCommentSchemaType = InferSchemaType<typeof PostCommentSchema>;
export type PostCommentDocument = HydratedDocument<PostCommentSchemaType>;

export const PostComment = model<PostCommentSchemaType>(
  "PostComment",
  PostCommentSchema,
);
