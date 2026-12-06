"use client";

import {
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import VoucherForm from "./VoucherForm";

const AddVoucher = () => {
  return (
    <SheetContent className="overflow-y-auto">
      <div className="px-4 pb-8">
        <SheetHeader>
          <SheetTitle className="mb-4">Add Voucher</SheetTitle>
          <SheetDescription>
            Create a discount code for the storefront.
          </SheetDescription>
        </SheetHeader>
        <div className="mt-6">
          <VoucherForm />
        </div>
      </div>
    </SheetContent>
  );
};

export default AddVoucher;
