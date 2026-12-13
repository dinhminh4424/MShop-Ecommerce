import crypto from "node:crypto";

/**
 * Smoke test E2E chạy trực tiếp vào stack docker compose (GĐ 1).
 * Chạy: pnpm e2e:smoke   (đọc STRIPE_WEBHOOK_SECRET từ .env ở repo root)
 *
 * Luồng: đăng ký user → admin login → tạo sản phẩm (Stripe sync) → tạo
 * checkout session thật → giả lập webhook Stripe có chữ ký → kiểm tra order
 * được tạo từ Kafka → chat upload + gửi tin nhắn kèm file.
 */
try {
  process.loadEnvFile();
} catch {
  // .env chưa có thì dùng biến môi trường sẵn có
}

// E2E_API_BASE=https://<domain> để chạy qua Nginx (GĐ 3); bỏ trống thì gọi thẳng port local.
const BASE = process.env.E2E_API_BASE || "";
const AUTH = BASE || "http://localhost:8003";
const PRODUCT = BASE || "http://localhost:8000";
const ORDER = BASE || "http://localhost:8001";
const PAY = BASE || "http://localhost:8002";
const CHAT = BASE || "http://localhost:8004";

const stamp = Date.now();
const email = `qa.${stamp}@ecom.dev`;
const username = `qa${stamp}`;
const password = "Qa@12345678";

const call = async (method, url, { token, body, headers = {} } = {}) => {
  const res = await fetch(url, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, json };
};

const step = (name, ok, detail) => {
  console.log(
    `${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  " + JSON.stringify(detail).slice(0, 260) : ""}`,
  );
  if (!ok) process.exitCode = 1;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const reg = await call("POST", `${AUTH}/auth/register`, {
  body: { email, username, password, firstName: "QA", lastName: "Flow" },
});
step(
  "1. register",
  reg.status === 201 && !!reg.json.token,
  reg.json.user ?? reg.json,
);
const userToken = reg.json.token;
const userId = reg.json.user?.id;

const adminLogin = await call("POST", `${AUTH}/auth/login`, {
  body: { email: "admin@ecom.dev", password: "Admin@12345" },
});
step(
  "2. admin login",
  adminLogin.status === 200 && adminLogin.json.user?.role === "admin",
);
const adminToken = adminLogin.json.token;

const cats = await call("GET", `${PRODUCT}/categories`);
const category = (
  Array.isArray(cats.json) ? cats.json : (cats.json.categories ?? [])
)[0];
step("3. list categories", !!category, category?.slug ?? cats.json);

const newProduct = await call("POST", `${PRODUCT}/products`, {
  token: adminToken,
  body: {
    name: `QA Jacket ${stamp}`,
    shortDescription: "QA e2e",
    description: "San pham tao boi script kiem thu E2E",
    price: 49.99,
    sizes: ["M", "L"],
    colors: ["black"],
    // Ảnh phải trỏ tới file có thật trong apps/client/public (featured.png nằm ở
    // gốc public, không phải trong /products)
    images: { black: "/products/1g.png" },
    categorySlug: category?.slug,
  },
});
step("4. create product", newProduct.status === 201, newProduct.json);
const productId = newProduct.json.product?.id;

await sleep(3500);

const session = await call("POST", `${PAY}/sessions/create-checkout-session`, {
  token: userToken,
  body: {
    cart: [
      {
        id: productId,
        name: `QA Jacket ${stamp}`,
        quantity: 1,
        // Size/màu được payment-service đính vào metadata Stripe để lưu vào đơn
        selectedSize: "M",
        selectedColor: "black",
        images: { black: "/products/1g.png" },
      },
    ],
  },
});
step(
  "5. create checkout session",
  session.status === 200 && !!session.json.clientSecret,
  session.json,
);
const clientSecret = session.json.clientSecret ?? "";
const sessionId = clientSecret.split("_secret_")[0];

const secret = process.env.STRIPE_WEBHOOK_SECRET;
const payloadObj = {
  id: `evt_e2e_${stamp}`,
  object: "event",
  created: Math.floor(Date.now() / 1000),
  type: "checkout.session.completed",
  data: {
    object: {
      id: sessionId,
      object: "checkout.session",
      client_reference_id: userId,
      customer_details: {
        email,
        address: {
          line1: "1 QA Street",
          city: "Ho Chi Minh",
          postal_code: "700000",
          country: "VN",
        },
      },
      collected_information: {
        shipping_details: {
          address: {
            line1: "1 QA Street",
            city: "Ho Chi Minh",
            postal_code: "700000",
            country: "VN",
          },
        },
      },
      amount_total: 4999,
      payment_status: "paid",
    },
  },
};
const payload = JSON.stringify(payloadObj);
const t = Math.floor(Date.now() / 1000);
const v1 = crypto
  .createHmac("sha256", secret)
  .update(`${t}.${payload}`)
  .digest("hex");
const webhook = await call("POST", `${PAY}/webhooks/stripe`, {
  headers: { "stripe-signature": `t=${t},v1=${v1}` },
  body: payloadObj,
});
step("6. stripe webhook (signed)", webhook.status === 200, webhook.json);

let orders = { status: 0, json: [] };
for (let i = 0; i < 10; i++) {
  orders = await call("GET", `${ORDER}/user-order`, { token: userToken });
  if (Array.isArray(orders.json) && orders.json.some((o) => o.email === email))
    break;
  await sleep(1000);
}
const myOrder = Array.isArray(orders.json)
  ? orders.json.find((o) => o.email === email)
  : null;
step(
  "7. order created from payment.successful",
  !!myOrder,
  myOrder ?? orders.json,
);

const firstItem = myOrder?.products?.[0];
step(
  "7b. product attributes persisted (size/color/image/productId)",
  firstItem?.size === "M" &&
    firstItem?.color === "black" &&
    !!firstItem?.image &&
    firstItem?.productId === productId,
  firstItem,
);

// product-service nhận order.stock qua Kafka rồi trừ kho (bất đồng bộ).
let stocked = null;
for (let i = 0; i < 10; i++) {
  stocked = await call("GET", `${PRODUCT}/products/${productId}`);
  const current = stocked.json?.product;
  if (current && current.stock === 99 && current.sold === 1) break;
  await sleep(1000);
}
step(
  "7c. stock deducted after payment",
  stocked?.json?.product?.stock === 99 && stocked?.json?.product?.sold === 1,
  stocked?.json?.product && {
    stock: stocked.json.product.stock,
    sold: stocked.json.product.sold,
  },
);

const fulfilProcessing = await call(
  "PATCH",
  `${ORDER}/orders/${myOrder._id}/fulfillment`,
  { token: adminToken, body: { status: "processing" } },
);
step(
  "7d. fulfillment: processing",
  fulfilProcessing.status === 200 &&
    fulfilProcessing.json?.order?.fulfillmentStatus === "processing",
  fulfilProcessing.json?.order?.fulfillmentStatus ?? fulfilProcessing.json,
);

const fulfilShipped = await call(
  "PATCH",
  `${ORDER}/orders/${myOrder._id}/fulfillment`,
  {
    token: adminToken,
    body: {
      status: "shipped",
      carrier: "E2E Express",
      trackingNumber: "E2E-123456",
    },
  },
);
step(
  "7e. fulfillment: shipped with tracking",
  fulfilShipped.status === 200 &&
    fulfilShipped.json?.order?.fulfillmentStatus === "shipped" &&
    fulfilShipped.json?.order?.trackingNumber === "E2E-123456",
  fulfilShipped.json?.order && {
    fulfillmentStatus: fulfilShipped.json.order.fulfillmentStatus,
    trackingNumber: fulfilShipped.json.order.trackingNumber,
  },
);

const convo = await call("POST", `${CHAT}/conversations/me`, {
  token: userToken,
  body: { name: "QA Flow", email },
});
step(
  "8. chat conversation",
  convo.status === 200 && !!convo.json._id,
  convo.json._id ?? convo.json,
);
const conversationId = convo.json._id;

const form = new FormData();
form.append(
  "file",
  new Blob([Buffer.from("e2e attachment")], { type: "image/png" }),
  "e2e.png",
);
const uploadRes = await fetch(`${CHAT}/uploads`, {
  method: "POST",
  headers: { authorization: `Bearer ${userToken}` },
  body: form,
});
const attachment = await uploadRes.json();
step(
  "9. chat upload",
  uploadRes.status === 201 && !!attachment.url,
  attachment,
);

const message = await call(
  "POST",
  `${CHAT}/conversations/${conversationId}/messages`,
  {
    token: userToken,
    body: {
      content: "E2E: don hang vua thanh toan",
      attachments: [attachment],
    },
  },
);
step(
  "10. send message with attachment",
  message.status === 201,
  message.json.id ?? message.json,
);

const messages = await call(
  "GET",
  `${CHAT}/conversations/${conversationId}/messages`,
  { token: userToken },
);
step(
  "11. read messages",
  Array.isArray(messages.json) && messages.json.length > 0,
  {
    count: messages.json?.length,
  },
);

const fileRes = await fetch(`${CHAT}${attachment.url}`);
step("12. attachment publicly served", fileRes.status === 200, {
  status: fileRes.status,
  url: attachment.url,
});

console.log(
  "\nSUMMARY:",
  JSON.stringify({
    email,
    userId,
    productId,
    sessionId,
    orderId: myOrder?.id,
    conversationId,
  }),
);
