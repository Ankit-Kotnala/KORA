import { notFound } from "next/navigation";

import CategoryPage from "@/components/category-page";
import { type StoreCategorySlug } from "@/lib/store-data";

const categorySlugs: StoreCategorySlug[] = ["men", "women", "jeans", "trousers", "chinos", "shorts"];

export function generateStaticParams() {
  return categorySlugs.map((category) => ({ category }));
}

export default async function CategoryRoute({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const [{ category }, { q }] = await Promise.all([params, searchParams]);
  if (!categorySlugs.includes(category as StoreCategorySlug)) notFound();
  return <CategoryPage slug={category as StoreCategorySlug} initialQuery={q ?? ""} />;
}
