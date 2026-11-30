"use client";

import { productApi } from "@/lib/api";

import { CategoryType } from "@repo/types";
import { useQuery, UseQueryResult } from "@tanstack/react-query";

const fetchCategories = async (): Promise<CategoryType[]> => {
  const res = await fetch(
    `${productApi}/categories`,
  );

  if (!res.ok) {
    throw new Error("Failed to fetch categories!");
  }

  const data: { categories: CategoryType[] } = await res.json();

  return data.categories;
};

export const useCategories = (): UseQueryResult<CategoryType[]> =>
  useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
    staleTime: 60_000,
  });
