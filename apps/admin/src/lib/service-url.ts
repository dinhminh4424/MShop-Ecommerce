/**
 * Địa chỉ backend dùng ở phía SERVER (Server Component).
 *
 * Trong Docker, `localhost` là chính container nên compose truyền tên service
 * trên network `ecom` qua biến không có tiền tố NEXT_PUBLIC_ (vd `http://product:8000`).
 * Khi chạy `pnpm dev` trên máy, các biến đó không tồn tại → fallback về
 * NEXT_PUBLIC_* (http://localhost:8000, port đã publish từ compose).
 *
 * KHÔNG import file này trong Client Component: biến server-only sẽ là
 * `undefined` ở bundle browser, nơi cần dùng `process.env.NEXT_PUBLIC_*`.
 */
export const productServiceUrl =
  process.env.PRODUCT_SERVICE_URL ??
  process.env.NEXT_PUBLIC_PRODUCT_SERVICE_URL ??
  "http://localhost:8000";

export const orderServiceUrl =
  process.env.ORDER_SERVICE_URL ??
  process.env.NEXT_PUBLIC_ORDER_SERVICE_URL ??
  "http://localhost:8001";

export const paymentServiceUrl =
  process.env.PAYMENT_SERVICE_URL ??
  process.env.NEXT_PUBLIC_PAYMENT_SERVICE_URL ??
  "http://localhost:8002";

export const chatServiceUrl =
  process.env.CHAT_SERVICE_URL ??
  process.env.NEXT_PUBLIC_CHAT_SERVICE_URL ??
  "http://localhost:8004";
