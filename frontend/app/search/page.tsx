import Link from "next/link";

import ProductCard from "@/components/product-card";
import { storeProducts } from "@/lib/store-data";

type SearchPageProps = {
  searchParams: Promise<{ q?: string | string[] }>;
};

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : q ?? "").trim();
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const products = query
    ? storeProducts.filter((product) => {
      const searchable = [product.name, product.category, product.department, product.label, product.color, product.description, product.slug, ...product.sizes].join(" ").toLowerCase();
      return terms.every((term) => searchable.includes(term));
    })
    : [];

  return <main className="listing-page">
    <div className="breadcrumbs section-shell"><Link href="/">Home</Link><span>/</span><span>Search</span></div>
    <div className="listing-title section-shell"><div><p className="eyebrow">KORA collection</p><h1>Search results</h1><p>{query ? <>Showing matches for “{query}”.</> : "Search fits, colours, and styles across the collection."}</p></div><span className="listing-count">{products.length} {products.length === 1 ? "piece" : "pieces"}</span></div>
    <section className="section-shell search-results-content" aria-label="Search results">
      {products.length > 0 ? <div className="product-grid listing-product-grid">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div> : <div className="empty-results"><p className="eyebrow">{query ? "No matches just yet" : "Find your pair"}</p><h2>{query ? "We couldn’t find that in the collection." : "Try a style, colour, or category."}</h2><p>{query ? "Try a different search, or browse all of our bottoms." : "Search for jeans, trousers, chinos, shorts, and more."}</p><Link className="button-dark" href="/men">Browse the collection <span aria-hidden="true">→</span></Link></div>}
    </section>
  </main>;
}
