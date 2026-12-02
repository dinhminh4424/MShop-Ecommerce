/**
 * Base URL cho mọi request API xuất phát từ browser.
 *
 * Request đi qua proxy cùng site (`app/api/proxy/[service]`), nơi Next đọc
 * cookie httpOnly và tự gắn `Authorization` — browser không bao giờ thấy token.
 */
const API_PROXY = process.env.NEXT_PUBLIC_API_PROXY ?? "/api/proxy";

export const productApi = `${API_PROXY}/product`;
export const orderApi = `${API_PROXY}/order`;
export const paymentApi = `${API_PROXY}/payment`;
export const chatApi = `${API_PROXY}/chat`;
export const socialApi = `${API_PROXY}/social`;
export const authApi = `${API_PROXY}/auth`;
