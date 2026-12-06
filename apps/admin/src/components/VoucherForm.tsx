"use client";

import { orderApi } from "@/lib/api";
import { voucherFormSchema, VoucherType } from "@repo/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import type { z } from "zod";
import { Button } from "./ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "./ui/form";
import { Input } from "./ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { Textarea } from "./ui/textarea";

type VoucherFormValues = z.input<typeof voucherFormSchema>;
type VoucherFormOutput = z.output<typeof voucherFormSchema>;

// datetime-local cần chuỗi "YYYY-MM-DDTHH:mm", bỏ phần giây/múi giờ của ISO
const toDateTimeLocal = (value?: string | null) =>
  value ? value.slice(0, 16) : "";

type VoucherFormProps = {
  // Có voucher = chế độ sửa, không có = tạo mới
  voucher?: VoucherType;
  onSuccess?: () => void;
};

const VoucherForm = ({ voucher, onSuccess }: VoucherFormProps) => {
  const router = useRouter();

  const form = useForm<VoucherFormValues, unknown, VoucherFormOutput>({
    resolver: zodResolver(voucherFormSchema),
    defaultValues: {
      code: voucher?.code ?? "",
      description: voucher?.description ?? "",
      discountType: voucher?.discountType ?? "percent",
      discountValue: voucher?.discountValue ?? 10,
      maxDiscountAmount: voucher?.maxDiscountAmount ?? 0,
      minOrderAmount: voucher?.minOrderAmount ?? 0,
      maxUses: voucher?.maxUses ?? 0,
      startsAt: toDateTimeLocal(voucher?.startsAt),
      expiresAt: toDateTimeLocal(voucher?.expiresAt),
    },
  });

  const discountType = form.watch("discountType");

  const mutation = useMutation({
    mutationFn: async (data: VoucherFormOutput) => {
      const payload = {
        ...data,
        code: data.code.toUpperCase(),
        startsAt: data.startsAt || null,
        expiresAt: data.expiresAt || null,
        // Giữ nguyên trạng thái bật/tắt khi sửa (đổi bằng action trong bảng)
        ...(voucher ? { active: voucher.active } : {}),
      };

      const res = await fetch(
        voucher ? `${orderApi}/vouchers/${voucher._id}` : `${orderApi}/vouchers`,
        {
          method: voucher ? "PUT" : "POST",
          body: JSON.stringify(payload),
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      if (!res.ok) {
        const body = await res.json().catch(() => null);

        throw new Error(body?.message ?? "Failed to save voucher!");
      }
    },
    onSuccess: () => {
      toast.success(voucher ? "Voucher updated 🎉" : "Voucher created 🎉");
      router.refresh();
      onSuccess?.();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  return (
    <Form {...form}>
      <form
        className="space-y-6"
        onSubmit={form.handleSubmit((data) => mutation.mutate(data))}
      >
        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Code</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  placeholder="SUMMER20"
                  className="uppercase"
                  onChange={(event) =>
                    field.onChange(event.target.value.toUpperCase())
                  }
                />
              </FormControl>
              <FormDescription>
                3-30 characters: letters, numbers, dash or underscore.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  rows={2}
                  placeholder="Giảm 20% cho đơn từ $50"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="discountType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Discount type</FormLabel>
                <FormControl>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">Percent (%)</SelectItem>
                      <SelectItem value="fixed">Fixed amount (USD)</SelectItem>
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="discountValue"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {discountType === "percent"
                    ? "Percent off (%)"
                    : "Amount off (USD)"}
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    value={String(field.value ?? "")}
                    type="number"
                    min={0}
                    step="0.01"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {discountType === "percent" && (
            <FormField
              control={form.control}
              name="maxDiscountAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Max discount (USD)</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={String(field.value ?? "")}
                      type="number"
                      min={0}
                      step="0.01"
                    />
                  </FormControl>
                  <FormDescription>0 = no cap.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          <FormField
            control={form.control}
            name="minOrderAmount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Min order (USD)</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    value={String(field.value ?? "")}
                    type="number"
                    min={0}
                    step="0.01"
                  />
                </FormControl>
                <FormDescription>0 = no minimum.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="maxUses"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Total uses</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    value={String(field.value ?? "")}
                    type="number"
                    min={0}
                    step={1}
                  />
                </FormControl>
                <FormDescription>
                  0 = unlimited. Each customer can use it once.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="startsAt"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Starts at</FormLabel>
                <FormControl>
                  <Input {...field} type="datetime-local" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="expiresAt"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Expires at</FormLabel>
                <FormControl>
                  <Input {...field} type="datetime-local" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <Button
          type="submit"
          disabled={mutation.isPending}
          className="disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {mutation.isPending
            ? "Submitting ...."
            : voucher
              ? "Save Changes"
              : "Create Voucher"}
        </Button>
      </form>
    </Form>
  );
};

export default VoucherForm;
