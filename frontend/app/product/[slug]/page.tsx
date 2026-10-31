import { notFound } from "next/navigation";

import ProductDetails from "@/components/product-details";
import { storeProducts } from "@/lib/store-data";

export function generateStaticParams() {
  return storeProducts.map((product) => ({ slug: product.slug }));
}

export default async function ProductRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = storeProducts.find((item) => item.slug === slug);
  if (!product) notFound();
  return <ProductDetails product={product} />;
}
