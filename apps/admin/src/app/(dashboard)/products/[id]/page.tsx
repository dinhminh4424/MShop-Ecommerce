import EditProduct from "@/components/EditProduct";
import ReviewStatusToggle from "@/components/ReviewStatusToggle";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { productServiceUrl } from "@/lib/service-url";
import { ProductType } from "@repo/types";
import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const getProduct = async (id: string): Promise<ProductType | null> => {
  try {
    const res = await fetch(`${productServiceUrl}/products/${id}`, {
      cache: "no-store",
    });

    if (!res.ok) {
      return null;
    }

    const data = await res.json();

    return data.product ?? null;
  } catch (error) {
    console.log("ERROR: ", error);
    return null;
  }
};

const formatPrice = (price: ProductType["price"]) =>
  `$${Number(price).toFixed(2)}`;

const formatDate = (value: unknown) => {
  if (!value) {
    return "-";
  }

  const date = new Date(value as string);

  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleString("en-US");
};

const ProductDetailPage = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  const { id } = await params;
  const product = await getProduct(id);

  if (!product) {
    return (
      <div className="flex flex-col items-center gap-4 py-16">
        <h1 className="text-xl font-semibold">Product not found</h1>
        <p className="text-sm text-muted-foreground">
          This product may have been deleted.
        </p>
        <Button asChild variant="outline">
          <Link href="/products">
            <ArrowLeft className="h-4 w-4" />
            Back to products
          </Link>
        </Button>
      </div>
    );
  }

  const images = (product.images as Record<string, string>) ?? {};
  const imageEntries = Object.entries(images).filter(([, url]) => Boolean(url));

  return (
    <div>
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/">Dashboard</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink href="/products">Products</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{product.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="mt-4 grid gap-6 lg:grid-cols-3">
        {/* LEFT */}
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-lg border border-border bg-card p-4 text-card-foreground">
            <h2 className="text-lg font-semibold">Images</h2>
            {imageEntries.length > 0 ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {imageEntries.map(([color, url]) => (
                  <div key={color} className="min-w-0 space-y-2">
                    <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-border bg-muted">
                      <Image
                        src={url}
                        alt={`${product.name} - ${color}`}
                        fill
                        sizes="(max-width: 640px) 100vw, 50vw"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full border border-border"
                        style={{ backgroundColor: color }}
                      />
                      <span className="text-sm capitalize text-muted-foreground">
                        {color}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                No images for this product.
              </p>
            )}
          </div>

          <div className="rounded-lg border border-border bg-card p-4 text-card-foreground">
            <h2 className="text-lg font-semibold">Description</h2>
            <div className="mt-4 space-y-4">
              <div>
                <h3 className="text-sm font-medium text-muted-foreground">
                  Short description
                </h3>
                <p className="mt-1">{product.shortDescription}</p>
              </div>
              <Separator />
              <div>
                <h3 className="text-sm font-medium text-muted-foreground">
                  Full description
                </h3>
                <p className="mt-1 whitespace-pre-line">
                  {product.description}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT */}
        <div className="space-y-6">
          <div className="rounded-lg border border-border bg-card p-4 text-card-foreground">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-xl font-semibold break-words">
                  {product.name}
                </h1>
                <p className="mt-1 text-2xl font-bold">
                  {formatPrice(product.price)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ReviewStatusToggle
                  productId={product.id}
                  reviewsClosed={product.reviewsClosed}
                />
                <EditProduct product={product} />
              </div>
            </div>

            <Separator className="my-4" />

            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">Product ID</dt>
                <dd className="font-medium">{product.id}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">Category</dt>
                <dd>
                  <Badge variant="secondary">{product.categorySlug}</Badge>
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-muted-foreground">Sizes</dt>
                <dd className="flex flex-wrap justify-end gap-1">
                  {product.sizes.length > 0 ? (
                    product.sizes.map((size) => (
                      <span
                        key={size}
                        className="rounded-md border border-border px-2 py-0.5 text-xs uppercase"
                      >
                        {size}
                      </span>
                    ))
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-muted-foreground">Colors</dt>
                <dd className="flex flex-wrap justify-end gap-2">
                  {product.colors.length > 0 ? (
                    product.colors.map((color) => (
                      <span
                        key={color}
                        className="flex items-center gap-1.5 text-xs capitalize"
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-border"
                          style={{ backgroundColor: color }}
                        />
                        {color}
                      </span>
                    ))
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </dd>
              </div>
            </dl>

            <Separator className="my-4" />

            <p className="text-xs text-muted-foreground">
              Created on {formatDate(product.createdAt)}
            </p>
            <p className="text-xs text-muted-foreground">
              Updated on {formatDate(product.updatedAt)}
            </p>
          </div>

          <Button asChild variant="outline" className="w-full">
            <Link href="/products">
              <ArrowLeft className="h-4 w-4" />
              Back to products
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ProductDetailPage;
