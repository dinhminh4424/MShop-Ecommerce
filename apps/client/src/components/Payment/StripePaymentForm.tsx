"use client";
import React, { useMemo } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { CheckoutElementsProvider } from "@stripe/react-stripe-js/checkout";
import { useAuth } from "@/components/providers/AuthProvider";
import { paymentApi } from "@/lib/api";
import CheckoutForm from "./CheckoutForm";
import { CartItemsType, ShippingFormInput } from "@repo/types";
import useCartStore from "@/stores/cartStore";
const stripe = loadStripe(
  "pk_test_51UWZjaASOmM0YZe9cWtiMISV6rImbE6jqs7bMphvIqI0M3ZHF19YZQvjII4MEXOT3LV58xmuaKSFY5AGimH2vxQo00z4CEOlpL",
);

const fetchClientSecret = async (cart: CartItemsType) => {
  // Proxy cùng site tự gắn access token từ cookie httpOnly
  const response = await fetch(
    `${paymentApi}/sessions/create-checkout-session`,
    {
      method: "POST",
      body: JSON.stringify({
        cart,
      }),
      headers: {
        "Content-Type": "application/json",
      },
    },
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new Error(
      errorData?.error ||
        errorData?.message ||
        "Failed to create checkout session",
    );
  }

  const json = await response.json();
  return json.clientSecret;
};

const StripePaymentForm = ({
  shippingForm,
}: {
  shippingForm: ShippingFormInput;
}) => {
  const { cart } = useCartStore();
  const { isLoaded, isSignedIn } = useAuth();

  const options = useMemo(() => {
    if (!isSignedIn) return null;

    return {
      clientSecret: fetchClientSecret(cart),
    };
  }, [cart, isSignedIn]);

  if (!isLoaded || !options) {
    return <div>Loading .............. </div>;
  }

  return (
    <CheckoutElementsProvider stripe={stripe} options={options}>
      <CheckoutForm shippingForm={shippingForm} />
    </CheckoutElementsProvider>
  );
};

export default StripePaymentForm;
