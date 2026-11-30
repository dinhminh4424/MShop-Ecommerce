import { DataTable } from "@/components/DataTable";
import { productApi } from "@/lib/api";
import { productServiceUrl } from "@/lib/service-url";
import { getSession } from "@/lib/session";
import { AdminReviewType, ProductsType, ReviewType } from "@repo/types";
import { columns } from "./columns";

const getData = async (): Promise<AdminReviewType[]> => {
  const session = await getSession();
  const token = session?.token;

  if (!token) {
    return [];
  }

  try {
    const [reviewsRes, productsRes] = await Promise.all([
      fetch(`${productServiceUrl}/reviews`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      }),
      fetch(`${productServiceUrl}/products`, {
        cache: "no-store",
      }),
    ]);

    if (!reviewsRes.ok) {
      return [];
    }

    const reviewsData = await reviewsRes.json();
    const reviews: ReviewType[] = reviewsData.reviews ?? [];

    let products: ProductsType = [];

    if (productsRes.ok) {
      const productsData = await productsRes.json();
      products = productsData.products ?? [];
    }

    const productById = new Map(
      products.map((product) => [product.id, product]),
    );

    return reviews.map((review) => {
      const product = productById.get(review.productId);

      return {
        ...review,
        productName: product?.name ?? `Product #${review.productId}`,
        productReviewsClosed: product?.reviewsClosed ?? false,
      };
    });
  } catch (error) {
    console.log("ERROR: ", error);

    return [];
  }
};

const ReviewsPage = async () => {
  const data = await getData();

  return (
    <div className="">
      <div className="mb-8 px-4 py-2 bg-secondary rounded-md">
        <h1 className="font-semibold">All Reviews</h1>
      </div>
      <DataTable
        columns={columns}
        data={data}
        emptyMessage="No reviews yet."
        bulkDelete={{
          endpoint: `${productApi}/reviews`,
          entity: "review",
        }}
      />
    </div>
  );
};

export default ReviewsPage;
