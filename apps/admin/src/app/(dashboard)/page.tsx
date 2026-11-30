import AppAreaChart from "@/components/AppAreaChart";
import AppBarChart from "@/components/AppBarChart";
import AppPieChart from "@/components/AppPieChart";
import CardList from "@/components/CardList";
import TodoList from "@/components/TodoList";
import { orderServiceUrl } from "@/lib/service-url";
import { getSession } from "@/lib/session";
import { OrderChartType } from "@repo/types";

/**
 * Nginx trả trang HTML 404 khi `location /order-chart` chưa được khai báo,
 * nên phải kiểm tra status + content-type trước khi `res.json()`.
 */
const getOrderChart = async (token?: string): Promise<OrderChartType[]> => {
  try {
    const res = await fetch(`${orderServiceUrl}/order-chart`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const isJson = res.headers
      .get("content-type")
      ?.includes("application/json");

    if (!res.ok || !isJson) {
      console.log("order-chart: ", res.status, await res.text());
      return [];
    }

    return (await res.json()) as OrderChartType[];
  } catch (error) {
    console.log("ERROR: ", error);
    return [];
  }
};

const Homepage = async () => {
  const session = await getSession();
  const orderChartData = getOrderChart(session?.token);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-4 gap-4">
      <div className="bg-primary-foreground p-4 rounded-lg lg:col-span-2 xl:col-span-1 2xl:col-span-2">
        <AppBarChart dataPromise={orderChartData} />
      </div>
      <div className="bg-primary-foreground p-4 rounded-lg">
        <CardList title="Latest Transactions" />
      </div>
      <div className="bg-primary-foreground p-4 rounded-lg">
        <AppPieChart />
      </div>
      <div className="bg-primary-foreground p-4 rounded-lg">
        <TodoList />
      </div>
      <div className="bg-primary-foreground p-4 rounded-lg lg:col-span-2 xl:col-span-1 2xl:col-span-2">
        <AppAreaChart />
      </div>
      <div className="bg-primary-foreground p-4 rounded-lg">
        <CardList title="Popular Products" />
      </div>
    </div>
  );
};

export default Homepage;
