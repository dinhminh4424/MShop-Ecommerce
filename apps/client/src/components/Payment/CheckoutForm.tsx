"use client";

import { ShippingFormInput } from "@repo/types";
import {
  PaymentElement,
  useCheckoutElements,
} from "@stripe/react-stripe-js/checkout";
import { CircleAlert, LoaderCircle, Lock } from "lucide-react";
import React, { useState } from "react";

const CheckoutForm = ({
  shippingForm,
}: {
  shippingForm: ShippingFormInput;
}) => {
  const checkoutState = useCheckoutElements();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (checkoutState.type === "loading") {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-sm text-gray-500">
        <LoaderCircle className="w-4 h-4 animate-spin" />
        Loading payment methods...
      </div>
    );
  }

  if (checkoutState.type === "error") {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
        <CircleAlert className="w-4 h-4 mt-0.5 shrink-0" />
        <p>{checkoutState.error.message}</p>
      </div>
    );
  }

  if (checkoutState.type !== "success") {
    return null;
  }

  const { checkout } = checkoutState;
  const total = checkout.total.total.amount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await checkout.updateEmail(shippingForm.email);
      await checkout.updateShippingAddress({
        name: shippingForm.name || "shipping_address",
        address: {
          line1: shippingForm.address,
          city: shippingForm.city,
          country: "US",
        },
      });

      const result = await checkout.confirm();

      if (result.type === "error") {
        setError(result.error.message);
      }
    } catch (err) {
      console.error("Payment confirmation error:", err);
      setError(
        err instanceof Error ? err.message : "Something went wrong, try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <PaymentElement options={{ layout: "accordion" }} />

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
            Processing...
          </>
        ) : (
          <>
            <Lock className="w-3.5 h-3.5" />
            Pay {total}
          </>
        )}
      </button>

      <p className="flex items-center justify-center gap-1 text-xs text-gray-400">
        <Lock className="w-3 h-3" />
        Payments are secure and encrypted by Stripe
      </p>
    </form>
  );
};

export default CheckoutForm;
