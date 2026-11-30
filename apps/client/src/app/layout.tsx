import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ChatWidget from "@/components/Chat/ChatWidget";
import { ToastContainer } from "react-toastify";
import { AuthProvider } from "@/components/providers/AuthProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "M. Store | Online Shopping", // Tiêu đề mặc định của website
    template: "%s | M. Store", // Template tiêu đề cho các trang con, ví dụ: Products | M. Store
  },
  description: "Discover quality products at great prices with M. Store.", // Mô tả website, hỗ trợ SEO và hiển thị trong kết quả tìm kiếm
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AuthProvider>
      <html lang="en">
        <body
          className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        >
          <div className="mx-auto p-4 sm:px-0 sm:max-w-xl md:max-w-2xl lg:max-w-3xl xl:max-w-4xl 2xl:max-w-5xl">
            <Navbar />
            {children}
            <Footer />
          </div>
          <ToastContainer position="bottom-right" />
          <ChatWidget />
        </body>
      </html>
    </AuthProvider>
  );
}
