"use client";

import {
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useCategories } from "@/hooks/useCategories";
import ProductForm from "./ProductForm";
import { ScrollArea } from "./ui/scroll-area";

const AddProduct = () => {
  const { data: categories = [] } = useCategories();

  return (
    <SheetContent>
      <ScrollArea className="h-screen">
        <div className="px-4 pb-8">
          <SheetHeader>
            <SheetTitle className="mb-4">Add Product</SheetTitle>
            <SheetDescription>
              Fill in the information below to create a new product.
            </SheetDescription>
          </SheetHeader>
          <ProductForm categories={categories} />
        </div>
      </ScrollArea>
    </SheetContent>
  );
};

export default AddProduct;
