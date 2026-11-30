import Image from "next/image";
import Link from "next/link";
import React from "react";

const Footer = () => {
  return (
    <div className="mt-16 flex flex-col gap-8 items-center md:flex-row md:items-start md:justify-between md:gap-0 bg-gray-800 p-8 rounded-lg">
      <div className="flex flex-col gap-4 items-center md:items-start">
        <Link href="/" className="flex items-center">
          <Image src="/logo.png" alt="DinhCongMinh" width={36} height={36} />
          <p className="hidden md:block text-md font-medium tracking-wider text-white">
            DINHCONGMINH.
          </p>
        </Link>
        <p className="text-sm text-gray-400">© 2024 Đinh Công Minh.</p>
        <p className="text-sm text-gray-400">All rights reserved.</p>
      </div>
      <div className="flex flex-col  text-sm gap-4 items-center md:items-start text-gray-400">
        <p className="text-sm text-amber-50">Links</p>
        <Link href="/" className="">
          Home
        </Link>
        <Link href="/contact" className="">
          Contact
        </Link>
        <Link href="/terms" className="">
          Terms of Service
        </Link>
        <Link href="/privacy" className="">
          Privacy Policy
        </Link>
      </div>
      <div className="flex flex-col  text-sm gap-4 items-center md:items-start text-gray-400">
        <p className="text-sm text-amber-50">Links</p>
        <Link href="/" className="">
          All Products
        </Link>
        <Link href="/new-arrivals" className="">
          New Arrivals
        </Link>
        <Link href="/best-sellers" className="">
          Best Sellers
        </Link>
        <Link href="/sales" className="">
          Sales & Refunds
        </Link>
      </div>
      <div className="flex flex-col  text-sm gap-4 items-center md:items-start text-gray-400">
        <p className="text-sm text-amber-50">Links</p>
        <Link href="/about" className="">
          About Us
        </Link>
        <Link href="/contact" className="">
          Contact
        </Link>
        <Link href="/blog" className="">
          Blog
        </Link>
        <Link href="/affiliate" className="">
          Affiliate Program
        </Link>
      </div>
    </div>
  );
};

export default Footer;
