"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import {
  displayNameOf,
  resolveSocialMedia,
  socialFetch,
  uploadSocialImage,
} from "@/lib/social-client";
import type {
  SocialPostType,
  SocialProductRefType,
  SocialUploadType,
} from "@repo/types";
import { ImagePlus, LoaderCircle, Send, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";

type ComposerProps = {
  /** Sản phẩm đang chờ chia sẻ (đến từ trang chi tiết sản phẩm) */
  initialProduct?: SocialProductRefType | null;
  onCreated: (post: SocialPostType) => void;
  onClearProduct?: () => void;
  placeholder?: string;
};

const Composer = ({
  initialProduct = null,
  onCreated,
  onClearProduct,
  placeholder = "Bạn đang nghĩ gì? Chia sẻ với cộng đồng...",
}: ComposerProps) => {
  const { isLoaded, isSignedIn, user } = useAuth();

  const [content, setContent] = useState("");
  const [image, setImage] = useState<SocialUploadType | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    setIsUploading(true);
    setError(null);

    try {
      setImage(await uploadSocialImage(file));
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Không thể tải ảnh lên!",
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (isSubmitting) return;

    const text = content.trim();

    if (!text && !image && !initialProduct) {
      setError("Hãy nhập nội dung, chọn ảnh hoặc chia sẻ sản phẩm!");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await socialFetch("/posts", {
        method: "POST",
        body: JSON.stringify({
          content: text,
          image: image?.url ?? "",
          product: initialProduct,
        }),
      });

      const post = (await res.json()) as SocialPostType;

      onCreated(post);
      setContent("");
      setImage(null);
      onClearProduct?.();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Không thể đăng bài, vui lòng thử lại!",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoaded && !isSignedIn) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-gray-200 p-5 text-center">
        <p className="text-sm text-gray-600">
          Đăng nhập để đăng bài, theo dõi và nhắn tin với cộng đồng.
        </p>
        <Link
          href="/sign-in"
          className="rounded-md bg-gray-800 px-4 py-2 text-sm font-medium text-white hover:bg-gray-900"
        >
          Đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 rounded-lg border border-gray-200 p-4"
    >
      <div className="flex gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-800 text-sm font-medium text-white">
          {displayNameOf(user ?? {})
            .charAt(0)
            .toUpperCase()}
        </div>
        <textarea
          value={content}
          onChange={(event) => setContent(event.target.value)}
          placeholder={placeholder}
          rows={3}
          maxLength={2000}
          className="flex-1 resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gray-400"
        />
      </div>

      {image && (
        <div className="relative w-fit">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resolveSocialMedia(image.url)}
            alt={image.name}
            className="max-h-48 rounded-md object-cover"
          />
          <button
            type="button"
            aria-label="Xoá ảnh"
            onClick={() => setImage(null)}
            className="absolute -right-2 -top-2 rounded-full bg-gray-800 p-1 text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {initialProduct && (
        <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 p-2">
          {initialProduct.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={initialProduct.image}
              alt={initialProduct.name}
              className="h-14 w-14 rounded-md object-cover"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs text-gray-500">Đang chia sẻ sản phẩm</p>
            <p className="truncate text-sm font-medium">
              {initialProduct.name}
            </p>
            <p className="text-sm text-gray-600">
              ${initialProduct.price.toFixed(2)}
            </p>
          </div>
          <button
            type="button"
            aria-label="Bỏ chia sẻ sản phẩm"
            onClick={onClearProduct}
            className="text-gray-400 hover:text-gray-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="flex items-center justify-between border-t border-gray-100 pt-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={handleFileSelect}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading || isSubmitting}
          className="flex items-center gap-1.5 rounded-md border border-gray-200 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50"
        >
          {isUploading ? (
            <LoaderCircle className="h-4 w-4 animate-spin" />
          ) : (
            <ImagePlus className="h-4 w-4" />
          )}
          Ảnh
        </button>

        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-400">{content.length}/2000</span>
          <button
            type="submit"
            disabled={isSubmitting || isUploading}
            className="flex items-center gap-1.5 rounded-md bg-gray-800 px-4 py-1.5 text-sm font-medium text-white hover:bg-gray-900 disabled:opacity-50"
          >
            {isSubmitting ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Đăng
          </button>
        </div>
      </div>
    </form>
  );
};

export default Composer;
