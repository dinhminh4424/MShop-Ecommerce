import type { Product } from "@repo/product-db";
import z from "zod";

export type CartItemType = Product & {
  quantity: number;
  selectedColor: string;
  selectedSize: string;
};

export type CartItemsType = CartItemType[];

export const ShippingFormSchema = z.object({
  name: z.string().min(1, "Name is required!"),
  email: z.email("Invalid email address!"),
  phone: z
    .string()
    .min(7, "Phone number must be at least 7 digits!")
    .max(15, "Phone number must be at most 15 digits!")
    .regex(
      /^\+?[0-9]*$/,
      "Phone number must contain only numbers and can start with a + sign!",
    ),
  address: z.string().min(1, "Address is required!"),
  city: z.string().min(1, "City is required!"),
});

export type ShippingFormInput = z.infer<typeof ShippingFormSchema>;

export type CartStoreStateType = {
  cart: CartItemsType;
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
};

export type CartStoreActionsType = {
  addToCart: (product: CartItemType) => void;
  removeFromCart: (product: CartItemType) => void;
  clearCart: () => void;
};
