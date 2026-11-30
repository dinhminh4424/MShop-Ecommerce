import AccountForm from "@/components/AccountForm";
import { fetchCurrentUser } from "@/lib/auth-server";
import { getSession } from "@/lib/session";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "My Account",
};

const AccountPage = async () => {
  const session = await getSession();

  if (!session) redirect("/sign-in");

  const user = await fetchCurrentUser(session.token);

  if (!user) redirect("/sign-in");

  return (
    <div className="mt-8">
      <div className="mb-6">
        <h1 className="text-2xl font-medium">My Account</h1>
        <p className="text-sm text-gray-500">
          Update your profile information and avatar.
        </p>
      </div>
      <AccountForm user={user} />
    </div>
  );
};

export default AccountPage;
