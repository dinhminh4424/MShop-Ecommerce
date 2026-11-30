import { paymentServiceUrl } from "@/lib/service-url";
import { ArrowRight, CircleCheckBig, CircleX, Receipt } from "lucide-react";
import { Metadata } from "next";
import Link from "next/link";
import React from "react";

export const metadata: Metadata = {
  title: "Payment Result",
};

type SessionData = {
  status?: string;
  paymentStatus?: string;
  /** Chỉ có ở phiên thanh toán local: card | bank_transfer | cod */
  method?: string;
  error?: string;
};

const methodLabels: Record<string, string> = {
  card: "Credit / debit card",
  bank_transfer: "Bank transfer",
  cod: "Cash on delivery",
};

const fetchSession = async (sessionId: string): Promise<SessionData | null> => {
  try {
    const res = await fetch(`${paymentServiceUrl}/sessions/${sessionId}`, {
      cache: "no-store",
    });

    if (!res.ok) {
      return null;
    }

    return (await res.json()) as SessionData;
  } catch (error) {
    console.error("Failed to fetch checkout session:", error);
    return null;
  }
};

const toneStyles = {
  success: "bg-green-100 text-green-600",
  error: "bg-red-100 text-red-500",
  neutral: "bg-gray-100 text-gray-400",
};

const ResultCard = ({
  icon,
  tone,
  title,
  description,
  children,
}: {
  icon: React.ReactNode;
  tone: keyof typeof toneStyles;
  title: string;
  description: string;
  children?: React.ReactNode;
}) => {
  return (
    <div className="w-full max-w-md shadow-lg border-1 border-gray-100 rounded-lg p-8 flex flex-col items-center gap-6 text-center">
      <div
        className={`w-16 h-16 rounded-full flex items-center justify-center ${toneStyles[tone]}`}
      >
        {icon}
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-medium">{title}</h1>
        <p className="text-sm text-gray-500">{description}</p>
      </div>
      {children}
    </div>
  );
};

const Actions = () => {
  return (
    <div className="w-full flex flex-col gap-3">
      <Link
        href="/orders"
        className="w-full bg-gray-800 hover:bg-gray-900 transition-all duration-300 text-white p-2 rounded-lg cursor-pointer flex items-center justify-center gap-2 font-medium"
      >
        View your orders
        <ArrowRight className="w-3 h-3" />
      </Link>
      <Link
        href="/"
        className="w-full border-1 border-gray-200 hover:bg-gray-50 transition-all duration-300 p-2 rounded-lg text-sm font-medium flex items-center justify-center"
      >
        Continue shopping
      </Link>
    </div>
  );
};

const ReturnPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ session_id: string } | undefined>;
}) => {
  const sessionId = (await searchParams)?.session_id;

  if (!sessionId) {
    return (
      <div className="mt-16 flex justify-center">
        <ResultCard
          icon={<Receipt className="w-8 h-8" />}
          tone="neutral"
          title="No payment session found"
          description="This link does not include a checkout session. If you have just paid, you can check your orders instead."
        >
          <Actions />
        </ResultCard>
      </div>
    );
  }

  const session = await fetchSession(sessionId);

  if (!session?.status) {
    return (
      <div className="mt-16 flex justify-center">
        <ResultCard
          icon={<CircleX className="w-8 h-8" />}
          tone="error"
          title="We could not verify your payment"
          description="The payment service did not return this checkout session. If your card was charged, the order should still appear in your order history."
        >
          <Actions />
        </ResultCard>
      </div>
    );
  }

  const isPaid =
    session.paymentStatus === "paid" ||
    session.paymentStatus === "no_payment_required";

  const isCashOnDelivery = session.method === "cod";

  return (
    <div className="mt-16 flex justify-center">
      <ResultCard
        icon={
          isPaid ? (
            <CircleCheckBig className="w-8 h-8" />
          ) : (
            <CircleX className="w-8 h-8" />
          )
        }
        tone={isPaid ? "success" : "error"}
        title={isPaid ? "Thank you for your order" : "Payment not completed"}
        description={
          isPaid
            ? isCashOnDelivery
              ? "Your order is confirmed. Please pay the courier in cash when the parcel arrives."
              : "Your payment was successful. We are preparing your order and will email you the details shortly."
            : "Your payment was not completed, so no order has been placed. You can go back to your cart and try again."
        }
      >
        {/* SUMMARY */}
        <div className="w-full flex flex-col gap-3 rounded-lg bg-gray-50 p-4 text-sm">
          <div className="flex items-center justify-between gap-4">
            <span className="text-gray-500">Session</span>
            <span className="font-medium truncate">
              {`${sessionId.slice(0, 10)}...${sessionId.slice(-4)}`}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-gray-500">Checkout status</span>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-gray-700">
              {session.status}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-gray-500">Payment</span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                isPaid
                  ? "bg-green-100 text-green-700"
                  : "bg-amber-100 text-amber-700"
              }`}
            >
              {session.paymentStatus}
            </span>
          </div>
          {session.method && (
            <div className="flex items-center justify-between gap-4">
              <span className="text-gray-500">Method</span>
              <span className="font-medium">
                {methodLabels[session.method] ?? session.method}
              </span>
            </div>
          )}
        </div>
        <Actions />
        {isPaid && (
          <p className="text-xs text-gray-400">
            It may take a few seconds for your order to appear in the list.
          </p>
        )}
      </ResultCard>
    </div>
  );
};

export default ReturnPage;
