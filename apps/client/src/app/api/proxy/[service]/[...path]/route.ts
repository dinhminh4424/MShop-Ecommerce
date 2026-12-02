import { NextResponse } from "next/server";

import { resolveSession } from "@/lib/auth-server";

/** Map tên service trên URL → địa chỉ thật (chỉ đọc ở server, browser không thấy). */
const SERVICE_URLS: Record<string, string | undefined> = {
  product:
    process.env.PRODUCT_SERVICE_URL ??
    process.env.NEXT_PUBLIC_PRODUCT_SERVICE_URL,
  order:
    process.env.ORDER_SERVICE_URL ?? process.env.NEXT_PUBLIC_ORDER_SERVICE_URL,
  payment:
    process.env.PAYMENT_SERVICE_URL ??
    process.env.NEXT_PUBLIC_PAYMENT_SERVICE_URL,
  chat:
    process.env.CHAT_SERVICE_URL ?? process.env.NEXT_PUBLIC_CHAT_SERVICE_URL,
  social:
    process.env.SOCIAL_SERVICE_URL ??
    process.env.NEXT_PUBLIC_SOCIAL_SERVICE_URL,
  auth:
    process.env.AUTH_SERVICE_URL ?? process.env.NEXT_PUBLIC_AUTH_SERVICE_URL,
};

/** Header không được forward nguyên trạng sang service / về browser. */
const DROP_REQUEST_HEADERS = new Set([
  "host",
  "connection",
  "content-length",
  "cookie",
  "authorization",
  "accept-encoding",
  "transfer-encoding",
]);

const DROP_RESPONSE_HEADERS = new Set([
  "connection",
  "content-encoding",
  "content-length",
  "keep-alive",
  "set-cookie",
  "transfer-encoding",
]);

interface ProxyContext {
  params: Promise<{ service: string; path: string[] }>;
}

const forward = async (
  request: Request,
  context: ProxyContext,
): Promise<Response> => {
  const { service, path } = await context.params;
  const baseUrl = SERVICE_URLS[service];

  if (!baseUrl) {
    return NextResponse.json(
      { message: `Unknown service: ${service}` },
      { status: 404 },
    );
  }

  const { token, setCookies } = await resolveSession();

  const requestHeaders = new Headers();

  request.headers.forEach((value, key) => {
    if (!DROP_REQUEST_HEADERS.has(key.toLowerCase())) {
      requestHeaders.set(key, value);
    }
  });

  // Endpoint công khai (products, categories…) vẫn gọi được khi chưa đăng nhập;
  // endpoint cần quyền sẽ tự trả 401 từ service.
  if (token) {
    requestHeaders.set("Authorization", `Bearer ${token}`);
  }

  const method = request.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";
  const search = new URL(request.url).search;
  const targetUrl = `${baseUrl}/${path.join("/")}${search}`;

  const upstream = await fetch(targetUrl, {
    method,
    headers: requestHeaders,
    body: hasBody ? await request.arrayBuffer() : undefined,
    redirect: "manual",
    cache: "no-store",
  });

  const responseHeaders = new Headers();

  upstream.headers.forEach((value, key) => {
    if (!DROP_RESPONSE_HEADERS.has(key.toLowerCase())) {
      responseHeaders.set(key, value);
    }
  });

  setCookies.forEach((cookie) => responseHeaders.append("Set-Cookie", cookie));

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
};

export {
  forward as GET,
  forward as POST,
  forward as PUT,
  forward as PATCH,
  forward as DELETE,
  forward as HEAD,
};
