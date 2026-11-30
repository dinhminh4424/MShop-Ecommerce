import { DataTable } from "@/components/DataTable";
import { productApi } from "@/lib/api";
import { productServiceUrl } from "@/lib/service-url";
import { ProductsType } from "@repo/types";
import { columns } from "./columns";

const getData = async (): Promise<ProductsType> => {
  try {
    const res = await fetch(`${productServiceUrl}/products`);

    const data = await res.json();

    const products: ProductsType = data.products;

    console.log("products: ", products);

    return products;
  } catch (error) {
    console.log("ERROR: ", error);
    return [];
  }
};

const ProductPage = async () => {
  const data = await getData();
  return (
    <div className="">
      <div className="mb-8 px-4 py-2 bg-secondary rounded-md">
        <h1 className="font-semibold">All Products</h1>
      </div>
      <DataTable
        columns={columns}
        data={data}
        bulkDelete={{
          endpoint: `${productApi}/products`,
          entity: "product",
        }}
      />
    </div>
  );
};

export default ProductPage;
