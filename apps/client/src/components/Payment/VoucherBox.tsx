"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { orderApi } from "@/lib/api";
import type { VoucherValidationType } from "@repo/types";
import { BadgePercent, LoaderCircle, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type VoucherBoxProps = {
  subtotal: number;
  applied: VoucherValidationType | null;
  onApplied: (voucher: VoucherValidationType) => void;
  onClear: () => void;
};

/** Ô nhập mã giảm giá trong giỏ hàng; mã hợp lệ do order-service xác thực. */
const VoucherBox = ({
  subtotal,
  applied,
  onApplied,
  onClear,
}: VoucherBoxProps) => {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const applyVoucher = async (event: FormEvent) => {
    event.preventDefault();

    if (!isLoaded || isChecking) return;

    if (!isSignedIn) {
      router.push("/sign-in");
      return;
    }

    const normalizedCode = code.trim();

    if (!normalizedCode) {
      setError("Vui lòng nhập mã giảm giá!");
      return;
    }

    if (subtotal <= 0) {
      setError("Giỏ hàng của bạn đang trống!");
      return;
    }

    setIsChecking(true);
    setError(null);

    try {
      const res = await fetch(`${orderApi}/vouchers/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: normalizedCode, subtotal }),
      });
      const data = (await res.json().catch(() => null)) as
        | (VoucherValidationType & { message?: string })
        | null;

      if (!res.ok || !data) {
        throw new Error(data?.message ?? "Mã giảm giá không hợp lệ!");
      }

      onApplied(data);
      setCode("");
    } catch (applyError) {
      setError(
        applyError instanceof Error
          ? applyError.message
          : "Không thể áp dụng mã giảm giá!",
      );
    } finally {
      setIsChecking(false);
    }
  };

  if (applied) {
    return (
      <div className="flex items-start justify-between gap-2 rounded-md border border-green-200 bg-green-50 px-3 py-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-green-700">
            <BadgePercent className="h-3.5 w-3.5" />
            Mã {applied.voucher.code}
          </p>
          <p className="truncate text-xs text-green-600">
            {applied.voucher.description || "Voucher đang được áp dụng"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          aria-label="Bỏ mã giảm giá"
          className="rounded-md p-1 text-green-700 hover:bg-green-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={applyVoucher} className="flex flex-col gap-2">
      <label htmlFor="voucher-code" className="text-sm text-gray-500">
        Mã giảm giá
      </label>
      <div className="flex items-center gap-2">
        <input
          id="voucher-code"
          value={code}
          onChange={(event) => {
            setCode(event.target.value.toUpperCase());
            setError(null);
          }}
          disabled={isChecking}
          maxLength={30}
          placeholder="Nhập mã giảm giá..."
          className="min-w-0 flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm uppercase outline-none focus:border-gray-400 disabled:bg-gray-50"
        />
        <button
          type="submit"
          disabled={isChecking || !code.trim()}
          className="rounded-lg bg-gray-800 px-3 py-2 text-sm font-medium text-white hover:bg-gray-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isChecking ? (
            <LoaderCircle className="h-4 w-4 animate-spin" />
          ) : (
            "Áp dụng"
          )}
        </button>
      </div>

      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}

      {isLoaded && !isSignedIn && (
        <p className="text-xs text-gray-400">
          Đăng nhập để sử dụng mã giảm giá.
        </p>
      )}
    </form>
  );
};

export default VoucherBox;
