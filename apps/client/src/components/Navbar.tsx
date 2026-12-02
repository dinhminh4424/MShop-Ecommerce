"use client";

import Image from "next/image";
import Link from "next/link";
import React from "react";
import SearchBar from "./SearchBar";
import { Bell, Home, MessageSquare, Users } from "lucide-react";
import ShoppingCartIcon from "./ShoppingCartIcon";
import { useAuth } from "./providers/AuthProvider";
import ProfileButton from "./ProfileButton";

const Navbar = () => {
  const { isLoaded, isSignedIn } = useAuth();

  return (
    <nav className="w-full flex justify-between items-center border-b border-gray-200 pb-4">
      {/* LEFT */}
      <Link href="/" className="flex items-center">
        <Image
          src="/logo.png"
          alt="DinhCongMinh"
          width={36}
          height={36}
          className="w-6 h-6 md:w-9 md:h-9"
        />
        <p className="hidden md:block text-md font-medium tracking-tighter">
          DINHCONGMINH.
        </p>
      </Link>

      {/* RIGHT */}
      <div className="flex items-center gap-6">
        <SearchBar />
        <Link href="/">
          <Home className="w-4 h-4 text-gray-600" />
        </Link>
        <Link href="/social" aria-label="Cộng đồng">
          <Users className="w-4 h-4 text-gray-600" />
        </Link>
        <Link href="/social/messages" aria-label="Tin nhắn cộng đồng">
          <MessageSquare className="w-4 h-4 text-gray-600" />
        </Link>
        <Bell className="w-4 h-4 text-gray-600" />
        <ShoppingCartIcon />
        {isLoaded && !isSignedIn && (
          <Link
            href="/sign-in"
            className="text-sm font-medium text-gray-600 hover:text-black transition-all duration-300"
          >
            Sign In
          </Link>
        )}
        {isLoaded && isSignedIn && <ProfileButton />}
      </div>
    </nav>
  );
};

export default Navbar;
