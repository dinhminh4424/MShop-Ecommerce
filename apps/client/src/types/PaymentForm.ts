import z from "zod";

const onlyDigits = (value: string) => value.replace(/\D/g, "");

/** Thuật toán Luhn — bắt số thẻ gõ sai trước khi gửi lên server. */
const isValidCardNumber = (value: string) => {
  const digits = onlyDigits(value);

  if (digits.length < 13 || digits.length > 19) {
    return false;
  }

  let sum = 0;

  for (let i = 0; i < digits.length; i++) {
    let digit = Number(digits[digits.length - 1 - i]);

    if (i % 2 === 1) {
      digit *= 2;

      if (digit > 9) {
        digit -= 9;
      }
    }

    sum += digit;
  }

  return sum % 10 === 0;
};

/** MM/YY phải còn hạn: tính tới hết tháng ghi trên thẻ. */
const isFutureExpiry = (value: string) => {
  const [month, year] = value.split("/").map(Number);

  if (!month || !year) {
    return false;
  }

  const expiry = new Date(2000 + year, month);

  return expiry > new Date();
};

export const PaymentFormSchema = z.object({
  cardHolder: z.string().trim().min(2, "Please enter the name on your card!"),
  cardNumber: z
    .string()
    .refine(isValidCardNumber, "This card number is not valid!"),
  expirationDate: z
    .string()
    .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, "Expiration date must be MM/YY!")
    .refine(isFutureExpiry, "This card has expired!"),
  cvv: z.string().regex(/^\d{3,4}$/, "CVV must be 3 or 4 digits!"),
});

export type PaymentFormInput = z.infer<typeof PaymentFormSchema>;

/** 4 số cuối là dữ liệu duy nhất được gửi lên server. */
export const getCardLast4 = (cardNumber: string) =>
  onlyDigits(cardNumber).slice(-4);

export const getCardBrand = (cardNumber: string) => {
  const digits = onlyDigits(cardNumber);

  if (/^4/.test(digits)) return "visa";
  if (/^5[1-5]/.test(digits)) return "mastercard";
  if (/^3[47]/.test(digits)) return "amex";

  return "card";
};

/** Hiển thị số thẻ theo nhóm 4 số trong lúc nhập. */
export const formatCardNumber = (value: string) =>
  onlyDigits(value)
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, "$1 ");

/** Tự chèn dấu "/" khi nhập ngày hết hạn (MM/YY). */
export const formatExpiry = (value: string) => {
  const digits = onlyDigits(value).slice(0, 4);

  return digits.length > 2
    ? `${digits.slice(0, 2)}/${digits.slice(2)}`
    : digits;
};
