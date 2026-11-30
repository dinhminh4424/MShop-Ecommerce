"use client";

import { paymentApi } from "@/lib/api";
import useCartStore from "@/stores/cartStore";
import {
  PaymentFormInput,
  PaymentFormSchema,
  formatCardNumber,
  formatExpiry,
  getCardBrand,
  getCardLast4,
} from "@/types/PaymentForm";
import { ShippingFormInput } from "@repo/types";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Banknote,
  CircleAlert,
  CreditCard,
  Landmark,
  LoaderCircle,
  Lock,
  ShoppingCart,
  Truck,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { Controller, SubmitHandler, useForm } from "react-hook-form";

const paymentMethods = [
  {
    id: "card",
    label: "Credit / debit card",
    description: "Visa, Mastercard, American Express",
    icon: CreditCard,
  },
  {
    id: "bank_transfer",
    label: "Bank transfer",
    description: "Transfer to our business account",
    icon: Landmark,
  },
  {
    id: "cod",
    label: "Cash on delivery",
    description: "Pay when the parcel arrives",
    icon: Banknote,
  },
] as const;

type PaymentMethod = (typeof paymentMethods)[number]["id"];

const PaymentForm = ({ shippingForm }: { shippingForm: ShippingFormInput }) => {
  const router = useRouter();
  const { cart, clearCart } = useCartStore();

  const [method, setMethod] = useState<PaymentMethod>("card");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<PaymentFormInput>({
    resolver: zodResolver(PaymentFormSchema),
  });

  const total = cart.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0,
  );

  const placeOrder = async (card?: { brand: string; last4: string }) => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`${paymentApi}/sessions/local-checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cart, shippingForm, method, card }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(
          data?.error || data?.message || "Failed to place the order",
        );
      }

      clearCart();
      router.push(`/return?session_id=${data.sessionId}`);
    } catch (err) {
      console.error("Checkout error:", err);
      setError(
        err instanceof Error ? err.message : "Something went wrong, try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const onSubmit: SubmitHandler<PaymentFormInput> = (data) => {
    if (method === "card") {
      return placeOrder({
        brand: getCardBrand(data.cardNumber),
        last4: getCardLast4(data.cardNumber),
      });
    }

    return placeOrder();
  };

  return (
    <form className="flex flex-col gap-6" onSubmit={handleSubmit(onSubmit)}>
      {/* CHỌN PHƯƠNG THỨC THANH TOÁN */}
      <div className="flex flex-col gap-3">
        <p className="text-xs text-gray-500 font-medium">Payment method</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {paymentMethods.map(({ id, label, description, icon: Icon }) => {
            const active = method === id;

            return (
              <button
                type="button"
                key={id}
                aria-pressed={active}
                onClick={() => {
                  setMethod(id);
                  setError(null);
                }}
                className={`flex flex-col gap-1 rounded-lg border bg-white p-3 text-left transition-all duration-200 cursor-pointer ${
                  active
                    ? "border-gray-800 ring-1 ring-gray-800"
                    : "border-gray-200 hover:border-gray-300"
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${active ? "text-gray-800" : "text-gray-400"}`}
                />
                <span className="text-sm font-medium text-gray-800">
                  {label}
                </span>
                <span className="text-xs text-gray-500">{description}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* THẺ */}
      {method === "card" && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-500 font-medium">
              Name on card
            </label>
            <input
              type="text"
              id="cardHolder"
              autoComplete="cc-name"
              className="border-b border-gray-200 py-2 outline-none text-sm"
              placeholder="Đinh Công Minh"
              {...register("cardHolder")}
            />
            {errors.cardHolder && (
              <p className="text-xs text-red-500">
                {errors.cardHolder.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <label className="text-xs text-gray-500 font-medium">
                Card number
              </label>
              <Image
                src="/cards.png"
                alt="Accepted cards"
                width={50}
                height={25}
                className="rounded-md"
              />
            </div>
            <Controller
              control={control}
              name="cardNumber"
              render={({ field }) => (
                <input
                  type="text"
                  id="cardNumber"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  className="border-b border-gray-200 py-2 outline-none text-sm"
                  placeholder="4242 4242 4242 4242"
                  value={formatCardNumber(field.value ?? "")}
                  onChange={(e) =>
                    field.onChange(formatCardNumber(e.target.value))
                  }
                  onBlur={field.onBlur}
                />
              )}
            />
            {errors.cardNumber && (
              <p className="text-xs text-red-500">
                {errors.cardNumber.message}
              </p>
            )}
          </div>

          <div className="flex gap-4">
            <div className="flex-1 flex flex-col gap-1">
              <label className="text-xs text-gray-500 font-medium">
                Expiry date
              </label>
              <Controller
                control={control}
                name="expirationDate"
                render={({ field }) => (
                  <input
                    type="text"
                    id="expirationDate"
                    inputMode="numeric"
                    autoComplete="cc-exp"
                    className="border-b border-gray-200 py-2 outline-none text-sm w-full"
                    placeholder="MM/YY"
                    value={formatExpiry(field.value ?? "")}
                    onChange={(e) =>
                      field.onChange(formatExpiry(e.target.value))
                    }
                    onBlur={field.onBlur}
                  />
                )}
              />
              {errors.expirationDate && (
                <p className="text-xs text-red-500">
                  {errors.expirationDate.message}
                </p>
              )}
            </div>

            <div className="flex-1 flex flex-col gap-1">
              <label className="text-xs text-gray-500 font-medium">CVV</label>
              <input
                type="password"
                id="cvv"
                inputMode="numeric"
                autoComplete="cc-csc"
                maxLength={4}
                className="border-b border-gray-200 py-2 outline-none text-sm w-full"
                placeholder="123"
                {...register("cvv")}
              />
              {errors.cvv && (
                <p className="text-xs text-red-500">{errors.cvv.message}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CHUYỂN KHOẢN */}
      {method === "bank_transfer" && (
        <div className="flex flex-col gap-1 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
          <p className="font-medium text-gray-800">Bank transfer details</p>
          <p>Bank: Vietcombank — Branch: Ho Chi Minh City</p>
          <p>Account number: 0123456789</p>
          <p>Account holder: MSHOP ECOMMERCE</p>
          <p className="text-xs text-gray-500">
            Please use your email address as the transfer note. Your order is
            packed as soon as the transfer arrives.
          </p>
        </div>
      )}

      {/* COD */}
      {method === "cod" && (
        <div className="flex items-start gap-2 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
          <Truck className="w-4 h-4 mt-0.5 shrink-0 text-gray-400" />
          <p>
            You pay the courier in cash when the parcel is delivered. Please
            keep your phone reachable on the delivery day.
          </p>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
          <CircleAlert className="w-4 h-4 mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-gray-800 hover:bg-gray-900 disabled:bg-gray-300 disabled:cursor-not-allowed transition-all duration-300 text-white p-2 rounded-lg cursor-pointer flex items-center justify-center gap-2 font-medium"
      >
        {loading ? (
          <>
            <LoaderCircle className="w-4 h-4 animate-spin" />
            Placing order...
          </>
        ) : method === "card" ? (
          <>
            <Lock className="w-3.5 h-3.5" />
            Pay ${total.toFixed(2)}
          </>
        ) : (
          <>
            <ShoppingCart className="w-3.5 h-3.5" />
            Place order
          </>
        )}
      </button>

      <p className="flex items-center justify-center gap-1 text-xs text-gray-400">
        <Lock className="w-3 h-3" />
        {method === "card"
          ? "Only the last 4 digits of your card are kept with the order"
          : "No payment is charged in this demo store"}
      </p>
    </form>
  );
};

export default PaymentForm;
