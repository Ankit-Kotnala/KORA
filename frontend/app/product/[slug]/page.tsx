import { notFound } from "next/navigation";

import ProductDetails from "@/components/product-details";
import { storeProducts, type StoreModel } from "@/lib/store-data";

export function generateStaticParams() {
  return storeProducts.map((product) => ({ slug: product.slug }));
}

export default async function ProductRoute({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const [{ slug }, { model }] = await Promise.all([params, searchParams]);
  const product = storeProducts.find((item) => item.slug === slug);
  if (!product) notFound();
  const requestedModel = Array.isArray(model) ? model[0] : model;
  const initialModel: StoreModel | undefined = requestedModel === "men" ? "Men" : requestedModel === "women" ? "Women" : undefined;
  return <ProductDetails product={product} initialModel={initialModel} />;
}
