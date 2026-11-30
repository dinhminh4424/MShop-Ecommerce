"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { UpdateProfileSchema, type AuthUser } from "@repo/types";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "react-toastify";

const CLOUDINARY_CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
/** Preset unsigned giống trang admin — không cần API key ở browser. */
const CLOUDINARY_UPLOAD_PRESET = "E-commerce";

type AccountFormProps = {
  user: AuthUser;
};

const AccountForm = ({ user }: AccountFormProps) => {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [imageUrl, setImageUrl] = useState(user.imageUrl);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const displayName =
    [firstName, lastName].filter(Boolean).join(" ") || user.username;
  const initials = (firstName?.[0] ?? user.email[0] ?? "U").toUpperCase();

  const uploadAvatar = async (file: File) => {
    if (!CLOUDINARY_CLOUD_NAME) {
      toast.error("Cloudinary is not configured!");

      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();

      formData.append("file", file);
      formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
        { method: "POST", body: formData },
      );

      const data = await res.json();

      if (!data?.secure_url) {
        throw new Error(data?.error?.message ?? "Upload failed!");
      }

      setImageUrl(data.secure_url);
      toast.success("Avatar uploaded 🎉");
    } catch (uploadError) {
      toast.error(
        uploadError instanceof Error ? uploadError.message : "Upload failed!",
      );
    } finally {
      setIsUploading(false);

      // Cho phép chọn lại cùng một file
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsed = UpdateProfileSchema.safeParse({
      firstName,
      lastName,
      imageUrl,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid input!");

      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(data?.message ?? "Failed to update profile!");
      }

      toast.success("Profile updated 🎉");

      // Đồng bộ avatar/tên ở navbar rồi render lại Server Component
      await refreshUser();
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Failed to update profile!",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-lg flex flex-col gap-5 border border-gray-100 shadow-lg rounded-lg p-6"
    >
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-full overflow-hidden bg-gray-200 flex items-center justify-center text-lg font-medium text-gray-600">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt={displayName}
              className="w-full h-full object-cover"
            />
          ) : (
            initials
          )}
        </div>
        <div className="flex flex-col gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];

              if (file) void uploadAvatar(file);
            }}
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="text-sm px-3 py-1.5 rounded-md border border-gray-300 hover:bg-gray-50 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isUploading ? "Uploading ...." : "Change photo"}
          </button>
          {imageUrl ? (
            <button
              type="button"
              onClick={() => setImageUrl("")}
              className="text-xs text-red-600 hover:underline cursor-pointer"
            >
              Remove photo
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">{displayName}</p>
        <p className="text-sm text-gray-500">
          {user.email} · @{user.username}
        </p>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">First name</span>
        <input
          value={firstName}
          onChange={(event) => setFirstName(event.target.value)}
          autoComplete="given-name"
          required
          className="rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-gray-500"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Last name</span>
        <input
          value={lastName}
          onChange={(event) => setLastName(event.target.value)}
          autoComplete="family-name"
          required
          className="rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-gray-500"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Username</span>
        <input
          value={user.username}
          readOnly
          className="rounded-md border border-gray-200 bg-gray-50 p-2 text-sm text-gray-500"
        />
      </label>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <button
        type="submit"
        disabled={isSaving || isUploading}
        className="self-start rounded-md bg-black text-white px-4 py-2 text-sm hover:bg-gray-800 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        {isSaving ? "Saving ...." : "Save changes"}
      </button>
    </form>
  );
};

export default AccountForm;
