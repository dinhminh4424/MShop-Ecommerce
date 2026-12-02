import mongoose, { HydratedDocument, InferSchemaType, model } from "mongoose";
const { Schema } = mongoose;

/** Quan hệ theo dõi một chiều: followerId theo dõi followingId. */
const FollowSchema = new Schema(
  {
    followerId: {
      type: String,
      required: true,
      index: true,
    },
    followingId: {
      type: String,
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

FollowSchema.index({ followerId: 1, followingId: 1 }, { unique: true });

export type FollowSchemaType = InferSchemaType<typeof FollowSchema>;
export type FollowDocument = HydratedDocument<FollowSchemaType>;

export const Follow = model<FollowSchemaType>("Follow", FollowSchema);
