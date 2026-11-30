"use client";

import { authApi } from "@/lib/api";

import { zodResolver } from "@hookform/resolvers/zod";
import { AuthUser, EditUserFormSchema } from "@repo/types";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import type { z } from "zod";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "./ui/form";
import { Input } from "./ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";

type EditUserFormValues = z.infer<typeof EditUserFormSchema>;

type UserEditFormProps = {
  user: AuthUser;
  onSuccess?: () => void;
};

const CLOUDINARY_CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
/** Preset unsigned giống ProductForm — không cần API key ở browser. */
const CLOUDINARY_UPLOAD_PRESET = "E-commerce";

const UserEditForm = ({ user, onSuccess }: UserEditFormProps) => {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const form = useForm<EditUserFormValues>({
    resolver: zodResolver(EditUserFormSchema),
    defaultValues: {
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.username,
      email: user.email,
      password: "",
      imageUrl: user.imageUrl,
      role: user.role,
      banned: user.banned,
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: EditUserFormValues) => {
      // Bỏ mật khẩu rỗng: admin chỉ đổi khi thực sự nhập mật khẩu mới
      const { password, ...rest } = data;
      const payload = { ...rest, ...(password ? { password } : {}) };

      const res = await fetch(`${authApi}/users/${user.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);

        throw new Error(body?.message ?? "Failed to update user!");
      }
    },
    onSuccess: () => {
      toast.success("User updated success 🎉");

      router.refresh();
      onSuccess?.();
    },
    onError: (error) => {
      console.log("ERROR: ", error);
      toast.error(error.message);
    },
  });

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

      form.setValue("imageUrl", data.secure_url, { shouldDirty: true });
      toast.success("Avatar uploaded 🎉");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed!");
    } finally {
      setIsUploading(false);

      // Cho phép chọn lại cùng một file
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <Form {...form}>
      <form
        className="space-y-8"
        onSubmit={form.handleSubmit((data) => mutation.mutate(data))}
      >
        <FormField
          control={form.control}
          name="imageUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Avatar</FormLabel>
              <div className="flex items-center gap-4">
                <Avatar className="size-16">
                  <AvatarImage
                    src={field.value || undefined}
                    alt={user.username}
                  />
                  <AvatarFallback>
                    {(
                      user.firstName?.[0] ??
                      user.email[0] ??
                      "U"
                    ).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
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
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {isUploading ? "Uploading ...." : "Change photo"}
                  </Button>
                  {field.value ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        form.setValue("imageUrl", "", { shouldDirty: true })
                      }
                    >
                      Remove photo
                    </Button>
                  ) : null}
                </div>
              </div>
              <FormDescription>
                Upload an avatar; the URL is stored on the account.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="firstName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>First Name</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormDescription>Enter the first name.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="lastName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Last Name</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormDescription>Enter the last name.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="username"
          render={({ field }) => (
            <FormItem>
              <FormLabel>UserName</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormDescription>Enter the username.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input {...field} placeholder="user@example.com" />
              </FormControl>
              <FormDescription>
                Changing the email does not change the login of existing
                sessions.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>New Password</FormLabel>
              <FormControl>
                <Input {...field} type="password" placeholder="••••••••" />
              </FormControl>
              <FormDescription>
                Leave blank to keep the current password. Setting a new one
                signs the user out of every device.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="role"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Role</FormLabel>
              <FormControl>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">User</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </FormControl>
              <FormDescription>
                Admin accounts can access this dashboard.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="banned"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Status</FormLabel>
              <FormControl>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="user-banned"
                    checked={field.value}
                    onCheckedChange={(checked) =>
                      field.onChange(checked === true)
                    }
                  />
                  <label htmlFor="user-banned" className="text-sm">
                    Banned (cannot sign in)
                  </label>
                </div>
              </FormControl>
              <FormDescription>
                Banning a user revokes every refresh token immediately.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button
          type="submit"
          disabled={mutation.isPending || isUploading}
          className="disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {mutation.isPending ? "Submitting ...." : "Save Changes"}
        </Button>
      </form>
    </Form>
  );
};

export default UserEditForm;
