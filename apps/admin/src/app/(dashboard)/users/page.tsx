import { AUTH_SERVICE_URL } from "@/lib/auth-server";
import { getSession } from "@/lib/session";
import { AuthUser } from "@repo/types";
import { columns } from "./columns";
import { DataTable } from "./data-table";

const getData = async (): Promise<{ data: AuthUser[]; totalCount: number }> => {
  try {
    const session = await getSession();

    const res = await fetch(`${AUTH_SERVICE_URL}/users`, {
      headers: {
        Authorization: `Bearer ${session?.token}`,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`auth-service responded with ${res.status}`);
    }

    const data = await res.json();
    return data;
  } catch (error) {
    console.log("ERROR: ", error);
    return { data: [], totalCount: 0 };
  }
};

const UsersPage = async () => {
  const res = await getData();
  return (
    <div className="">
      <div className="mb-8 px-4 py-2 bg-secondary rounded-md">
        <h1 className="font-semibold">All Users</h1>
      </div>
      <DataTable columns={columns} data={res.data} />
    </div>
  );
};

export default UsersPage;
