import mongoose, { HydratedDocument, InferSchemaType, model } from "mongoose";
const { Schema } = mongoose;

/**
 * Bản sao thông tin hiển thị của user trong mạng xã hội.
 * Mỗi user có đúng một profile, được upsert khi họ mở trang /social.
 * Số đếm được cập nhật tăng/giảm thay vì aggregate để feed đọc nhanh.
 */
const ProfileSchema = new Schema(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
    },
    username: {
      type: String,
      default: "",
    },
    image: {
      type: String,
      default: "",
    },
    bio: {
      type: String,
      default: "",
      maxlength: 200,
    },
    followerCount: {
      type: Number,
      default: 0,
    },
    followingCount: {
      type: Number,
      default: 0,
    },
    postCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

export type ProfileSchemaType = InferSchemaType<typeof ProfileSchema>;
export type ProfileDocument = HydratedDocument<ProfileSchemaType>;

export const Profile = model<ProfileSchemaType>("Profile", ProfileSchema);
