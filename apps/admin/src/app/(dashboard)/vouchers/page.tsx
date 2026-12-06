import { DataTable } from "@/components/DataTable";
import { orderApi } from "@/lib/api";
import { orderServiceUrl } from "@/lib/service-url";
import { getSession } from "@/lib/session";
import { VoucherType } from "@repo/types";
import { columns } from "./columns";

const getVouchers = async (): Promise<VoucherType[]> => {
  try {
    const session = await getSession();

    const res = await fetch(`${orderServiceUrl}/vouchers`, {
      headers: {
        Authorization: `Bearer ${session?.token}`,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return [];
    }

    const data = await res.json();

    return Array.isArray(data) ? (data as VoucherType[]) : [];
  } catch (error) {
    console.log("ERROR: ", error);
    return [];
  }
};

const VouchersPage = async () => {
  const vouchers = await getVouchers();

  return (
    <div className="">
      <div className="mb-8 px-4 py-2 bg-secondary rounded-md">
        <h1 className="font-semibold">All Vouchers</h1>
      </div>
      <DataTable
        columns={columns}
        data={vouchers.map((voucher) => ({ ...voucher, id: voucher._id }))}
        emptyMessage="No vouchers."
        bulkDelete={{
          endpoint: `${orderApi}/vouchers`,
          entity: "voucher",
        }}
      />
    </div>
  );
};

export default VouchersPage;
