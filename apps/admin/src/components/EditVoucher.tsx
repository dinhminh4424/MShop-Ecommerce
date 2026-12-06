"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "./ui/button";
import { VoucherType } from "@repo/types";
import { Pencil } from "lucide-react";
import { useState } from "react";
import VoucherForm from "./VoucherForm";

type EditVoucherSheetProps = {
  voucher: VoucherType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

// Sheet điều khiển từ bên ngoài, dùng được trong dropdown action
export const EditVoucherSheet = ({
  voucher,
  open,
  onOpenChange,
}: EditVoucherSheetProps) => {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        <div className="px-4 pb-8">
          <SheetHeader>
            <SheetTitle className="mb-4">Edit Voucher</SheetTitle>
            <SheetDescription>
              {`Update the information of "${voucher.code}".`}
            </SheetDescription>
          </SheetHeader>
          <div className="mt-6">
            {/* Mount lại mỗi lần mở để defaultValues luôn là dữ liệu mới nhất */}
            {open && (
              <VoucherForm
                voucher={voucher}
                onSuccess={() => onOpenChange(false)}
              />
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};

const EditVoucher = ({ voucher }: { voucher: VoucherType }) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <Pencil className="h-4 w-4" />
        Edit
      </Button>
      <EditVoucherSheet
        voucher={voucher}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
};

export default EditVoucher;
