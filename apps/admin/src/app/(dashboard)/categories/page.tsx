import { DataTable } from "@/components/DataTable";
import { productApi } from "@/lib/api";
import { productServiceUrl } from "@/lib/service-url";
import { CategoryType } from "@repo/types";
import { columns } from "./columns";

const getCategories = async (): Promise<CategoryType[]> => {
  try {
    const res = await fetch(`${productServiceUrl}/categories`, {
      cache: "no-store",
    });

    if (!res.ok) {
      return [];
    }

    const data: { categories: CategoryType[] } = await res.json();

    return data.categories;
  } catch (error) {
    console.log("ERROR: ", error);
    return [];
  }
};

const CategoriesPage = async () => {
  const categories = await getCategories();

  return (
    <div className="">
      <div className="mb-8 px-4 py-2 bg-secondary rounded-md">
        <h1 className="font-semibold">All Categories</h1>
      </div>
      <DataTable
        columns={columns}
        data={categories}
        emptyMessage="No categories."
        bulkDelete={{
          endpoint: `${productApi}/categories`,
          entity: "category",
        }}
      />
    </div>
  );
};

export default CategoriesPage;
