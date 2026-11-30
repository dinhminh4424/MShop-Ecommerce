"use client";

import { productApi } from "@/lib/api";

import { categoryFormSchema, CategoryType } from "@repo/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "./ui/sheet";

type CategoryFormValues = z.infer<typeof categoryFormSchema>;

type EditCategorySheetProps = {
  category: CategoryType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

// Sheet điều khiển từ bên ngoài, dùng được trong dropdown action
export const EditCategorySheet = ({
  category,
  open,
  onOpenChange,
}: EditCategorySheetProps) => {
  const router = useRouter();
  

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: category.name,
      slug: category.slug,
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: CategoryFormValues) => {

      const res = await fetch(
        `${productApi}/categories/${category.id}`,
        {
          method: "PUT",
          body: JSON.stringify(data),
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      if (!res.ok) {
        const body = await res.json().catch(() => null);

        throw new Error(body?.message ?? "Failed to update category!");
      }
    },
    onSuccess: () => {
      toast.success("Category updated success 🎉");
      onOpenChange(false);
      router.refresh();
    },
    onError: (error) => {
      console.log("ERROR: ", error);
      toast.error(error.message);
    },
  });

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen);

        if (nextOpen) {
          form.reset({ name: category.name, slug: category.slug });
        }
      }}
    >
      <SheetContent>
        <div className="px-4 pb-8">
          <SheetHeader>
            <SheetTitle className="mb-4">Edit Category</SheetTitle>
            <SheetDescription>
              {`Update the information of "${category.name}".`}
            </SheetDescription>
          </SheetHeader>
          <Form {...form}>
            <form
              className="space-y-8"
              onSubmit={form.handleSubmit((data) => mutation.mutate(data))}
            >
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormDescription>
                      Enter the display name of the category.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="slug"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Slug</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormDescription>
                      Slug is used by products and URLs. It cannot be changed
                      while products still use it.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                disabled={mutation.isPending}
                className="disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {mutation.isPending ? "Submitting ...." : "Save Changes"}
              </Button>
            </form>
          </Form>
        </div>
      </SheetContent>
    </Sheet>
  );
};

const EditCategory = ({ category }: { category: CategoryType }) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <Pencil className="h-4 w-4" />
        Edit
      </Button>
      <EditCategorySheet
        category={category}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
};

export default EditCategory;
