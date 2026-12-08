"use client";

import CartShoppingItem from "@/components/Shipping/CartShoppingItem";
import ShippingForm from "@/components/Shipping/ShippingForm";
import StripePaymentForm from "@/components/Payment/StripePaymentForm";
import VoucherBox from "@/components/Payment/VoucherBox";
import useCartStore from "@/stores/cartStore";
import { productApi } from "@/lib/api";
import { ShippingFormInput, VoucherValidationType } from "@repo/types";
import { ArrowRight } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";

const step = [
  { id: 1, name: "Shopping Cart" },
  { id: 2, name: "Shipping Address" },
  { id: 3, name: "Payment Method" },
];

// TEMPORARY
// const cartItems: CartItemsType = [
//   {
//     id: 1,
//     name: "Adidas CoreFit T-Shirt",
//     shortDescription:
//       "Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit.",
//     description:
//       "Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit. Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit. Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit.",
//     price: 39.9,
//     sizes: ["s", "m", "l", "xl", "xxl"],
//     colors: ["gray", "purple", "green"],
//     images: {
//       gray: "/products/1g.png",
//       purple: "/products/1p.png",
//       green: "/products/1gr.png",
//     },
//     quantity: 1,
//     selectedSize: "m",
//     selectedColor: "gray",
//   },
//   {
//     id: 2,
//     name: "Puma Ultra Warm Zip",
//     shortDescription:
//       "Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit.",
//     description:
//       "Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit. Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit. Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit.",
//     price: 59.9,
//     sizes: ["s", "m", "l", "xl"],
//     colors: ["gray", "green"],
//     images: { gray: "/products/2g.png", green: "/products/2gr.png" },
//     quantity: 2,
//     selectedSize: "l",
//     selectedColor: "green",
//   },
//   {
//     id: 3,
//     name: "Nike Air Essentials Pullover",
//     shortDescription:
//       "Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit.",
//     description:
//       "Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit. Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit. Lorem ipsum dolor sit amet consect adipisicing elit lorem ipsum dolor sit.",
//     price: 69.9,
//     sizes: ["s", "m", "l"],
//     colors: ["green", "blue", "black"],
//     images: {
//       green: "/products/3gr.png",
//       blue: "/products/3b.png",
//       black: "/products/3bl.png",
//     },
//     quantity: 1,
//     selectedSize: "s",
//     selectedColor: "blue",
//   },
// ];

const CartPage = () => {
  const searchParams = useSearchParams();
  const router = useRouter();

  const activeStep = parseInt(searchParams.get("step") || "1");

  const [shippingForm, setShippingForm] = useState<ShippingFormInput>();
  const [appliedVoucher, setAppliedVoucher] =
    useState<VoucherValidationType | null>(null);
  const [checkingStock, setCheckingStock] = useState(false);

  const { removeFromCart, cart } = useCartStore();

  const subtotal = useMemo(
    () =>
      cart.reduce(
        (total, item) => total + Number(item.price) * item.quantity,
        0,
      ),
    [cart],
  );
  const discount = appliedVoucher?.discountAmount ?? 0;
  const orderTotal = Math.max(subtotal - discount, 0);

  // Giỏ thay đổi thì mã đã áp không còn khớp tạm tính → bỏ để khách áp lại
  useEffect(() => {
    setAppliedVoucher((current) =>
      current && Math.abs(current.subtotal - subtotal) > 0.001
        ? null
        : current,
    );
  }, [subtotal]);

  // Đọc lại tồn kho mới nhất trước khi sang bước địa chỉ: giỏ có thể đã nằm
  // trong localStorage từ lâu, kho thì đã thay đổi.
  const handleContinue = async () => {
    if (checkingStock) return;

    setCheckingStock(true);

    try {
      const ids = [...new Set(cart.map((item) => String(item.id)))];

      const products = await Promise.all(
        ids.map(async (id) => {
          const res = await fetch(`${productApi}/products/${id}`);

          if (!res.ok) return null;

          const data = (await res.json().catch(() => null)) as {
            product?: { id: number; name: string; stock?: number };
          } | null;

          return data?.product ?? null;
        }),
      );

      const stockById = new Map<string, number>();

      for (const product of products) {
        if (product) {
          stockById.set(String(product.id), Number(product.stock ?? 0));
        }
      }

      const shortage = cart.find(
        (item) => (stockById.get(String(item.id)) ?? 0) < item.quantity,
      );

      if (shortage) {
        const available = stockById.get(String(shortage.id)) ?? 0;

        toast.error(
          available > 0
            ? `"${shortage.name}" chỉ còn ${available} sản phẩm!`
            : `"${shortage.name}" đã hết hàng!`,
        );

        return;
      }

      router.push("/cart?step=2", { scroll: false });
    } catch {
      toast.error("Không kiểm tra được tồn kho, vui lòng thử lại!");
    } finally {
      setCheckingStock(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 items-center justify-center mt-12">
      {/* TITLE */}
      <h1 className="text-2xl font-medium">Your Shopping Cart</h1>
      {/* STEPS */}
      <div className="flex flex-col lg:flex-row items-center gap-8 lg:gap-16">
        {step.map((s) => {
          return (
            <div
              className={`flex items-center gap-2 border-b-2 pb-4 ${activeStep === s.id ? "border-gray-800" : "border-gray-200"}`}
              key={s.id}
            >
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-white p-4 ${activeStep === s.id ? "bg-gray-800" : "bg-gray-400"}`}
              >
                {s.id}
              </div>
              <p
                className={`text-sm font-medium ${activeStep === s.id ? "text-gray-800" : "text-gray-400"}`}
              >
                {s.name}
              </p>
            </div>
          );
        })}
      </div>

      {/* STEP AND DETAILS  */}
      <div className="w-full flex flex-col lg:flex-row gap-16">
        {/* STEP */}
        <div className="w-full lg:w-7/12 shadow-lg border-1 border-gray-100 p-8 rounded-lg flex flex-col gap-8">
          {activeStep === 1 ? (
            cart.map((item) => {
              return (
                <CartShoppingItem
                  key={item.id + item.selectedColor + item.selectedSize}
                  product={item}
                  removeFromCart={removeFromCart}
                />
              );
            })
          ) : activeStep === 2 ? (
            <ShippingForm setShippingForm={setShippingForm} />
          ) : activeStep === 3 && shippingForm ? (
            // <PaymentForm />
            <StripePaymentForm
              shippingForm={shippingForm}
              voucherCode={appliedVoucher?.voucher.code ?? null}
            />
          ) : (
            <p className="text-sm text-gray-500">
              Please fill in the shipping form to continue.
            </p>
          )}
        </div>
        {/* DETAILS */}
        <div className="w-full lg:w-5/12 shadow-lg border-1 border-gray-100 p-8 rounded-lg flex flex-col gap-8 h-max">
          <h2 className="text-gray-800 font-semibold">Cart Details</h2>
          <div className=" flex flex-col gap-4">
            <div className="flex justify-between text-sm">
              {/* Subtotal */}
              <p className=" text-gray-500 ">Subtotal</p>
              <p className=" font-medium">${subtotal.toFixed(2)}</p>
            </div>
            {/* Voucher */}
            <VoucherBox
              subtotal={subtotal}
              applied={appliedVoucher}
              onApplied={setAppliedVoucher}
              onClear={() => setAppliedVoucher(null)}
            />
            {appliedVoucher && (
              <div className="flex justify-between text-sm text-green-600">
                <p>Giảm giá ({appliedVoucher.voucher.code})</p>
                <p className="font-medium">-${discount.toFixed(2)}</p>
              </div>
            )}
            {/* Shipping */}
            <div className="flex justify-between text-sm">
              <p className=" text-gray-500">Shipping</p>
              <p className=" font-medium">0</p>
            </div>

            {/* Total */}
            <hr className="border-gray-200" />

            <div className="flex justify-between ">
              <p className=" text-gray-800 font-semibold">Total</p>
              <p className=" font-medium ">${orderTotal.toFixed(2)}</p>
            </div>
          </div>
          {activeStep === 1 && (
            <button
              onClick={handleContinue}
              disabled={checkingStock}
              className="w-full bg-gray-800 hover:bg-gray-900 transition-all duration-300 text-white p-2 rounded-lg cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {checkingStock ? "Đang kiểm tra tồn kho..." : "Continue"}
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default CartPage;
