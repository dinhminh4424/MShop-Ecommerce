"use client";

import { productApi } from "@/lib/api";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  CategoryType,
  colors,
  ProductFormSchema,
  ProductType,
  sizes,
} from "@repo/types";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import type { z } from "zod";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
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

type ProductFormValues = z.infer<typeof ProductFormSchema>;

type ProductFormProps = {
  categories: CategoryType[];
  product?: ProductType;
  onSuccess?: () => void;
};

const toSizes = (values: ReadonlyArray<string>): ProductFormValues["sizes"] =>
  values.filter((value): value is (typeof sizes)[number] =>
    (sizes as readonly string[]).includes(value),
  );

const toColors = (values: ReadonlyArray<string>): ProductFormValues["colors"] =>
  values.filter((value): value is (typeof colors)[number] =>
    (colors as readonly string[]).includes(value),
  );

const ProductForm = ({ categories, product, onSuccess }: ProductFormProps) => {
  const router = useRouter();
  

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(ProductFormSchema),
    defaultValues: product
      ? {
          name: product.name,
          shortDescription: product.shortDescription,
          description: product.description,
          price: Number(product.price),
          stock: Number(product.stock ?? 0),
          categorySlug: product.categorySlug,
          sizes: toSizes(product.sizes),
          colors: toColors(product.colors),
          images: (product.images as Record<string, string> | null) ?? {},
        }
      : {
          name: "",
          categorySlug: "",
          description: "",
          shortDescription: "",
          price: 0,
          stock: 100,
          sizes: [],
          colors: [],
          images: {},
        },
  });

  const mutation = useMutation({
    mutationFn: async (data: ProductFormValues) => {

      const res = await fetch(
        `${productApi}/products${
          product ? `/${product.id}` : ""
        }`,
        {
          method: product ? "PUT" : "POST",
          body: JSON.stringify(data),
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      if (!res.ok) {
        const body = await res.json().catch(() => null);

        throw new Error(body?.message ?? "Failed to save product!");
      }
    },
    onSuccess: () => {
      toast.success(
        product ? "Product updated success 🎉" : "Product created success 🎉",
      );

      if (!product) {
        form.reset();
      }

      router.refresh();
      onSuccess?.();
    },
    onError: (error) => {
      console.log("ERROR: ", error);
      toast.error(error.message);
    },
  });

  return (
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
              <FormDescription>Enter the name of the product.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="shortDescription"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Short Description</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormDescription>
                Enter the short description of the product.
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
                <Textarea {...field} />
              </FormControl>
              <FormDescription>
                Enter the description of the product.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="price"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Price</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  value={field.value ?? ""}
                  onChange={(e) => {
                    field.onChange(
                      e.target.value === ""
                        ? undefined
                        : e.target.valueAsNumber,
                    );
                  }}
                />
              </FormControl>
              <FormDescription>Enter the price of the product.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="stock"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Stock</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={0}
                  step={1}
                  value={field.value ?? ""}
                  onChange={(e) => {
                    field.onChange(
                      e.target.value === ""
                        ? 0
                        : Math.max(Math.floor(e.target.valueAsNumber), 0),
                    );
                  }}
                />
              </FormControl>
              <FormDescription>
                Số lượng tồn kho hiện tại. Đơn thanh toán xong sẽ tự trừ kho.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="categorySlug"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Category</FormLabel>
              <FormControl>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.slug}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormControl>
              <FormDescription>
                Enter the category of the product.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="sizes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Sizes</FormLabel>
              <FormControl>
                <div className="grid grid-cols-3 gap-4 my-2">
                  {sizes.map((size) => (
                    <div className="flex items-center gap-2" key={size}>
                      <Checkbox
                        id={`size-${size}`}
                        checked={field.value?.includes(size)}
                        onCheckedChange={(checked) => {
                          const currentValues = field.value || [];

                          if (checked) {
                            field.onChange([...currentValues, size]);
                          } else {
                            field.onChange(
                              currentValues.filter((v) => v !== size),
                            );
                          }
                        }}
                      />
                      <label htmlFor={`size-${size}`} className="text-xs">
                        {size}
                      </label>
                    </div>
                  ))}
                </div>
              </FormControl>
              <FormDescription>
                Select the available sizes for the product.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="colors"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Colors</FormLabel>
              <FormControl>
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-4 my-2">
                    {colors.map((color) => (
                      <div className="flex items-center gap-2" key={color}>
                        <Checkbox
                          id={`color-${color}`}
                          checked={field.value?.includes(color)}
                          onCheckedChange={(checked) => {
                            const currentValues = field.value || [];

                            if (checked) {
                              field.onChange([...currentValues, color]);
                            } else {
                              field.onChange(
                                currentValues.filter((v) => v !== color),
                              );
                            }
                          }}
                        />
                        <label
                          htmlFor={`color-${color}`}
                          className="text-xs flex items-center gap-2"
                        >
                          <div
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          {color}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              </FormControl>
              <FormDescription>
                Select the available colors for the product.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="images"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Images</FormLabel>
              <FormControl>
                <div>
                  {form.watch("colors")?.map((color) => (
                    <div className="mb-4 flex items-center gap-4" key={color}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        <span className="text-sm font-medium min-w-[80px]">
                          {color}:
                        </span>
                      </div>
                      <Input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];

                          if (file) {
                            try {
                              const formData = new FormData();
                              formData.append("file", file);
                              formData.append("upload_preset", "E-commerce");

                              const res = await fetch(
                                `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`,
                                {
                                  method: "POST",
                                  body: formData,
                                },
                              );

                              const dataRes = await res.json();

                              if (dataRes.secure_url) {
                                const currentImages =
                                  form.getValues("images") || {};

                                form.setValue("images", {
                                  ...currentImages,
                                  [color]: dataRes.secure_url,
                                });
                              }
                            } catch (error) {
                              console.log(error);
                              toast.error("Upload Failed");
                            }
                          }
                        }}
                      />
                      {field.value?.[color] ? (
                        <div className="flex items-center gap-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={field.value[color]}
                            alt={color}
                            className="w-9 h-9 rounded object-cover border border-border"
                          />
                          <span className="text-sm text-muted-foreground">
                            Image selected
                          </span>
                        </div>
                      ) : (
                        <span className="text-sm text-red-600 dark:text-red-400">
                          Image required
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button
          type="submit"
          disabled={mutation.isPending}
          className="disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {mutation.isPending
            ? "Submitting ...."
            : product
              ? "Save Changes"
              : "Submit"}
        </Button>
      </form>
    </Form>
  );
};

export default ProductForm;
