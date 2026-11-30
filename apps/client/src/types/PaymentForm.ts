import z from "zod";

export const PaymentFormSchema = z.object({
  cardHolder: z.string().min(1, "Card is required!"),
  cardNumber: z
    .string()
    .min(16, "Card number must be at least 7 digits!")
    .max(16, "Card number must be at most 15 digits!"),
  expirationDate: z
    .string()
    .regex(
      /^(0[1-9]|1[0-2])\/\d{2}$/,
      "Expiration date must be in MM/YY format!",
    ),
  cvv: z.string().min(3, "CVV is required!").max(3, "CVV is required!"),
});

export type PaymentFormInput = z.infer<typeof PaymentFormSchema>;
