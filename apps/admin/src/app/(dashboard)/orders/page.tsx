import { orderServiceUrl } from "@/lib/service-url";
import { getSession } from "@/lib/session";
import { columns } from "./columns";
import { DataTable } from "./data-table";
import { OrderType } from "@repo/types";

const getData = async (): Promise<OrderType[]> => {
  try {
    const session = await getSession();

    const res = await fetch(`${orderServiceUrl}/orders`, {
      headers: {
        Authorization: `Bearer ${session?.token}`,
      },
    });

    const data = await res.json();

    console.log("DATA: ", data);

    return data;
  } catch (error) {
    console.log("ERROR: ", error);
    return [];
  }
};

const PaymentsPage = async () => {
  const data = await getData();
  return (
    <div className="">
      <div className="mb-8 px-4 py-2 bg-secondary rounded-md">
        <h1 className="font-semibold">All Payments</h1>
      </div>
      <DataTable columns={columns} data={data} />
    </div>
  );
};

export default PaymentsPage;
