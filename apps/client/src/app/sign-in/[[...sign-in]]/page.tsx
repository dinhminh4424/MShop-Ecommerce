"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { LoginSchema } from "@repo/types";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function Page() {
  const router = useRouter();
  const { signIn } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsed = LoginSchema.safeParse({ email, password });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid input!");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await signIn(parsed.data);
      router.push("/");
      router.refresh();
    } catch (signInError) {
      setError(
        signInError instanceof Error
          ? signInError.message
          : "Failed to sign in, please try again!",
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
          <h1 className="text-xl font-medium">Sign in</h1>
          <p className="text-sm text-gray-500">
            Welcome back! Please enter your details.
          </p>
        </div>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
            className="rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-gray-500"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Password</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            className="rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-gray-500"
          />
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
          {isSubmitting ? "Signing in..." : "Sign in"}
        </button>

        <p className="text-xs text-gray-500 text-center">
          Don&apos;t have an account?{" "}
          <Link
            href="/sign-up"
            className="font-medium underline underline-offset-4 hover:text-gray-800"
          >
            Create one
          </Link>
        </p>
      </form>
    </div>
  );
}
