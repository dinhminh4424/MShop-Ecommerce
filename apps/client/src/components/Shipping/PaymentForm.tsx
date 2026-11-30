import { PaymentFormInput, PaymentFormSchema } from "@/types/PaymentForm";
import { zodResolver } from "@hookform/resolvers/zod";
import { ShoppingCart } from "lucide-react";
import Image from "next/image";
import React from "react";
import { SubmitHandler, useForm } from "react-hook-form";

const PaymentForm = () => {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PaymentFormInput>({
    resolver: zodResolver(PaymentFormSchema),
  });

  const handlePaymentForm: SubmitHandler<PaymentFormInput> = () => {};

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={handleSubmit(handlePaymentForm)}
    >
      {/* cardHolder */}
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">
          Name on Card{" "}
        </label>
        <input
          type="text"
          id="cardHolder"
          className="border-b border-gray-200 py-2 outline-none text-sm"
          placeholder="Đinh Công Minh"
          {...register("cardHolder")}
        />
        {errors.cardHolder && (
          <p className="text-red-500">{errors.cardHolder?.message}</p>
        )}
      </div>
      {/* cardNumber */}
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">Card Number</label>
        <input
          type="number"
          id="cardNumber"
          className="border-b border-gray-200 py-2 outline-none text-sm"
          placeholder="123456789109"
          {...register("cardNumber")}
        />
        {errors.cardNumber && (
          <p className="text-red-500">{errors.cardNumber?.message}</p>
        )}
      </div>
      {/* expirationDate */}
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">
          Expiration Date
        </label>
        <input
          type="text"
          id="expirationDate"
          className="border-b border-gray-200 py-2 outline-none text-sm"
          placeholder="04/32"
          {...register("expirationDate")}
        />
        {errors.expirationDate && (
          <p className="text-red-500">{errors.expirationDate?.message}</p>
        )}
      </div>
      {/* expirationDate */}
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">cvv</label>
        <input
          type="text"
          id="cvv"
          className="border-b border-gray-200 py-2 outline-none text-sm"
          placeholder="999"
          {...register("cvv")}
        />
        {errors.cvv && <p className="text-red-500">{errors.cvv?.message}</p>}
      </div>
      <div className="flex items-center justify-start gap-2 mt-4">
        <Image
          src="/klarna.png"
          alt="klarna"
          width={50}
          height={25}
          className="rounded-md"
        />
        <Image
          src="/cards.png"
          alt="cards"
          width={50}
          height={25}
          className="rounded-md"
        />
        <Image
          src="/stripe.png"
          alt="stripe"
          width={50}
          height={25}
          className="rounded-md"
        />
      </div>
      <button
        type="submit"
        className="w-full bg-gray-800 hover:bg-gray-900 transition-all duration-300 text-white p-2 rounded-lg cursor-pointer flex items-center justify-center gap-2"
      >
        Checkout
        <ShoppingCart className="w-3 h-3" />
      </button>
    </form>
  );
};

export default PaymentForm;
