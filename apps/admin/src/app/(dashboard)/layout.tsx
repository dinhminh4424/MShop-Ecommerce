import AppSidebar from "@/components/AppSidebar";
import Navbar from "@/components/Navbar";
import SessionRefresher from "@/components/SessionRefresher";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AUTH_REFRESH_COOKIE, getSession } from "@/lib/session";
import { cookies } from "next/headers";

import { redirect } from "next/navigation";
import QueryProvider from "@/components/providers/QueryProvider";
import { ToastContainer } from "react-toastify";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get("sidebar_state")?.value === "true";

  const session = await getSession();

  // Access token đã hết hạn nhưng còn refresh token → để client gia hạn
  // rồi render lại, tránh đá người dùng về /sign-in mỗi 15 phút.
  if (!session) {
    if (cookieStore.get(AUTH_REFRESH_COOKIE)?.value) {
      return <SessionRefresher />;
    }

    redirect("/sign-in");
  }

  // Không phải Admin
  if (session.user.role !== "admin") {
    redirect("/unauthorized");
  }

  return (
    <QueryProvider>
      <div className="flex">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <SidebarProvider defaultOpen={defaultOpen}>
            <AppSidebar />
            <main className="w-full">
              <Navbar />
              <div className="px-4">{children}</div>
            </main>
          </SidebarProvider>
        </ThemeProvider>
      </div>
      <ToastContainer position="bottom-right" />
    </QueryProvider>
  );
}
