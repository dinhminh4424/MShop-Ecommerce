import ProductInteraction from "@/components/Product/ProductInteraction";
import ProductReviews from "@/components/Product/ProductReviews";
import { productServiceUrl } from "@/lib/service-url";
import { getSession } from "@/lib/session";
import { ProductReviewsType, ProductType } from "@repo/types";
import Image from "next/image";

// TEMPORARY
// const product: ProductType = mockProduct;

const fetchProduct = async (id: string) => {
  const res = await fetch(`${productServiceUrl}/products/${id}`);

  const data = await res.json();

  const product: ProductType = data.product;

  console.log("product: ", product);

  return product;
};

const emptyReviews: ProductReviewsType = {
  reviews: [],
  summary: { averageRating: 0, totalReviews: 0 },
};

const fetchReviews = async (
  id: string,
  token?: string | null,
): Promise<ProductReviewsType> => {
  try {
    const res = await fetch(`${productServiceUrl}/reviews/product/${id}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      cache: "no-store",
    });

    if (!res.ok) {
      return emptyReviews;
    }

    const data = await res.json();

    return {
      reviews: data.reviews ?? [],
      summary: data.summary ?? emptyReviews.summary,
    };
  } catch (error) {
    console.log("ERROR: ", error);

    return emptyReviews;
  }
};

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  const { id } = await params;

  const product: ProductType = await fetchProduct(id);

  return {
    title: product.name,
    describe: product.description,
  };
};

const ProductPage = async ({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ color: string; size: string }>;
}) => {
  const { color, size } = await searchParams;

  const { id } = await params;

  const product: ProductType = await fetchProduct(id);

  const session = await getSession();

  const userId = session?.user.sub ?? null;

  const isAdmin = session?.user.role === "admin";

  const reviewData = await fetchReviews(id, session?.token);

  const selectedSize = size || (product.sizes[0] as string);
  const selectedColor = color || (product.colors[0] as string);

  // Ảnh theo màu đang chọn, không có thì lấy ảnh đầu tiên (tránh `src=""`).
  const images = (product.images ?? {}) as Record<string, string>;
  const imageSrc = images[selectedColor] ?? Object.values(images)[0];

  return (
    <>
      <div className="flex flex-col gap-4 lg:flex-row md:gap-12 mt-12 ">
        {/* IMAGE */}
        <div className="w-full lg:w-5/12 relative aspect-[2/3] bg-gray-50">
          {imageSrc && (
            <Image
              fill
              src={imageSrc}
              alt={product.id + product.name}
              className="object-contain rounded-md"
            />
          )}
        </div>
        {/* DETAIL */}
        <div className="w-full lg:w-7/12 flex flex-col gap-4">
          <h1 className="text-2xl font-medium">{product.name}</h1>
          <p className="text-gray-500"> {product.description} </p>
          <h2 className="text-2xl font-semibold">
            ${Number(product.price).toFixed(2)}
          </h2>

          <ProductInteraction
            product={product}
            selectedSize={selectedSize}
            selectedColor={selectedColor}
          />

          {/* CARD INFO*/}
          <div className="flex items-center gap-2 mt-4">
            <Image
              src="/klarna.png"
              alt="klarna"
              width={50}
              height={25}
              className="rounded-md"
            />
            <Image
              src="/cards.png"
              alt="cards"
              width={50}
              height={25}
              className="rounded-md"
            />
            <Image
              src="/stripe.png"
              alt="stripe"
              width={50}
              height={25}
              className="rounded-md"
            />
          </div>
          <p className="text-gray-500 text-xs">
            By clicking Pay Now, you agree to our{" "}
            <span className="underline hover:text-black">
              Terms & Conditions
            </span>{" "}
            and{" "}
            <span className="underline hover:text-black">Privacy Policy</span>.
            You authorize us to charge your selected payment method for the
            total amount shown. All sales are subject to our return and{" "}
            <span className="underline hover:text-black">Refund Policies</span>.
          </p>
        </div>
      </div>

      <ProductReviews
        productId={product.id}
        initialData={reviewData}
        currentUserId={userId}
        reviewsClosed={product.reviewsClosed}
        isAdmin={isAdmin}
      />
    </>
  );
};

export default ProductPage;
