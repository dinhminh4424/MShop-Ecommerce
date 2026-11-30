import { getSession } from "@/lib/session";
import React from "react";

const page = async () => {
  const session = await getSession();
  const token = session?.token ?? null;

  console.log("TOKEN: ", token);

  // const resProduct = await fetch("http://localhost:8000/test", {
  //   headers: {
  //     Authorization: `Bearer ${token}`,
  //   },
  // });

  // const resOrder = await fetch("http://localhost:8001/test", {
  //   headers: {
  //     Authorization: `Bearer ${token}`,
  //   },
  // });

  // const resPayment = await fetch("http://localhost:8002/test", {
  //   headers: {
  //     Authorization: `Bearer ${token}`,
  //   },
  // });

  // const dataProduct = await resProduct.json();
  // const dataOrder = await resOrder.json();
  // const dataPayment = await resPayment.json();

  // console.log("dataProduct: ", dataProduct);
  // console.log("dataOrder: ", dataOrder);
  // console.log("dataPayment: ", dataPayment);

  return <div>Token: {token}</div>;
};

export default page;
