"use client";

import { useCategories } from "@/hooks/useCategories";
import { ProductType } from "@repo/types";
import { Pencil } from "lucide-react";
import { ComponentProps, useState } from "react";
import ProductForm from "./ProductForm";
import { Button } from "./ui/button";
import { ScrollArea } from "./ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "./ui/sheet";

type EditProductSheetProps = {
  product: ProductType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

// Sheet điều khiển từ bên ngoài, dùng được trong dropdown action
export const EditProductSheet = ({
  product,
  open,
  onOpenChange,
}: EditProductSheetProps) => {
  const { data: categories = [] } = useCategories();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <ScrollArea className="h-screen">
          <div className="px-4 pb-8">
            <SheetHeader>
              <SheetTitle className="mb-4">Edit Product</SheetTitle>
              <SheetDescription>
                {`Update the information of "${product.name}".`}
              </SheetDescription>
            </SheetHeader>
            <ProductForm
              product={product}
              categories={categories}
              onSuccess={() => onOpenChange(false)}
            />
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
};

type EditProductProps = {
  product: ProductType;
  defaultOpen?: boolean;
  variant?: ComponentProps<typeof Button>["variant"];
  size?: ComponentProps<typeof Button>["size"];
  label?: string;
};

const EditProduct = ({
  product,
  defaultOpen = false,
  variant = "default",
  size = "default",
  label = "Edit Product",
}: EditProductProps) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <>
      <Button variant={variant} size={size} onClick={() => setOpen(true)}>
        <Pencil className="h-4 w-4" />
        {label}
      </Button>
      <EditProductSheet product={product} open={open} onOpenChange={setOpen} />
    </>
  );
};

export default EditProduct;
