import { ShippingFormInput, ShippingFormSchema } from "@repo/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import React from "react";
import { SubmitHandler, useForm } from "react-hook-form";

const ShippingForm = ({
  setShippingForm,
}: {
  setShippingForm: (data: ShippingFormInput) => void;
}) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ShippingFormInput>({
    resolver: zodResolver(ShippingFormSchema),
  });

  const router = useRouter();

  const handleShippingForm: SubmitHandler<ShippingFormInput> = (data) => {
    setShippingForm(data);
    router.push("/cart?step=3", { scroll: false });
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={handleSubmit(handleShippingForm)}
    >
      {/* Name */}
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">Name</label>
        <input
          type="text"
          id="name"
          className="border-b border-gray-200 py-2 outline-none text-sm"
          placeholder="Đinh Công Minh"
          {...register("name")}
        />
        {errors.name && <p className="text-red-500">{errors.name?.message}</p>}
      </div>
      {/* Email */}
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">Email</label>
        <input
          type="text"
          id="email"
          className="border-b border-gray-200 py-2 outline-none text-sm"
          placeholder="Đinh Công Minh"
          {...register("email")}
        />
        {errors.email && (
          <p className="text-red-500">{errors.email?.message}</p>
        )}
      </div>
      {/* Phone */}
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">Phone</label>
        <input
          type="text"
          id="phone"
          className="border-b border-gray-200 py-2 outline-none text-sm"
          placeholder="Đinh Công Minh"
          {...register("phone")}
        />
        {errors.phone && (
          <p className="text-red-500">{errors.phone?.message}</p>
        )}
      </div>
      {/* Address */}
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">Address</label>
        <input
          type="text"
          id="address"
          className="border-b border-gray-200 py-2 outline-none text-sm"
          placeholder="Đinh Công Minh"
          {...register("address")}
        />
        {errors.address && (
          <p className="text-red-500">{errors.address?.message}</p>
        )}
      </div>
      {/* City */}
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">City</label>
        <input
          type="text"
          id="city"
          className="border-b border-gray-200 py-2 outline-none text-sm"
          placeholder="Đinh Công Minh"
          {...register("city")}
        />
        {errors.city && <p className="text-red-500">{errors.city?.message}</p>}
      </div>
      <button
        type="submit"
        className="w-full bg-gray-800 hover:bg-gray-900 transition-all duration-300 text-white p-2 rounded-lg cursor-pointer flex items-center justify-center gap-2"
      >
        Continue
        <ArrowRight className="w-3 h-3" />
      </button>
    </form>
  );
};

export default ShippingForm;
