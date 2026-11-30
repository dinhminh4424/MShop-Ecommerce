"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { RegisterSchema } from "@repo/types";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function Page() {
  const router = useRouter();
  const { signUp } = useAuth();

  const [values, setValues] = useState({
    firstName: "",
    lastName: "",
    username: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const update =
    (field: keyof typeof values) =>
    (event: React.ChangeEvent<HTMLInputElement>) =>
      setValues((prev) => ({ ...prev, [field]: event.target.value }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsed = RegisterSchema.safeParse(values);

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid input!");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await signUp(parsed.data);
      router.push("/");
      router.refresh();
    } catch (signUpError) {
      setError(
        signUpError instanceof Error
          ? signUpError.message
          : "Failed to create account, please try again!",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex items-center justify-center mt-16">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm flex flex-col gap-4 border border-gray-100 shadow-lg rounded-lg p-6"
      >
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-medium">Create account</h1>
          <p className="text-sm text-gray-500">
            Start shopping with M. Store today.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">First name</span>
            <input
              value={values.firstName}
              onChange={update("firstName")}
              required
              className="rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-gray-500"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Last name</span>
            <input
              value={values.lastName}
              onChange={update("lastName")}
              required
              className="rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-gray-500"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Username</span>
          <input
            value={values.username}
            onChange={update("username")}
            autoComplete="username"
            required
            className="rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-gray-500"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Email</span>
          <input
            type="email"
            value={values.email}
            onChange={update("email")}
            autoComplete="email"
            required
            className="rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-gray-500"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Password</span>
          <input
            type="password"
            value={values.password}
            onChange={update("password")}
            autoComplete="new-password"
            minLength={8}
            required
            className="rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-gray-500"
          />
          <span className="text-xs text-gray-400">At least 8 characters.</span>
        </label>

        {error && (
          <p className="rounded-md bg-red-50 border border-red-100 px-3 py-2 text-xs text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex items-center justify-center gap-2 rounded-md bg-gray-800 px-4 py-2 text-sm font-medium text-white hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
          {isSubmitting ? "Creating account..." : "Create account"}
        </button>

        <p className="text-xs text-gray-500 text-center">
          Already have an account?{" "}
          <Link
            href="/sign-in"
            className="font-medium underline underline-offset-4 hover:text-gray-800"
          >
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
