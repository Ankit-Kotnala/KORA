"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDownWideNarrow, ChevronDown, Filter, X } from "lucide-react";

import ProductCard from "@/components/product-card";
import { getCategoryTitle, productsForCategory, type StoreCategorySlug } from "@/lib/store-data";

const fitFilters = ["straight", "relaxed", "wide"] as const;
const sizes = ["28", "30", "32", "34", "36", "38"];
const categoryLinks = [
  ["Jeans", "/jeans"], ["Trousers", "/trousers"], ["Chinos", "/chinos"], ["Shorts", "/shorts"],
] as const;

export default function CategoryPage({ slug, initialQuery = "" }: { slug: StoreCategorySlug; initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [activeFits, setActiveFits] = useState<string[]>([]);
  const [activeSizes, setActiveSizes] = useState<string[]>([]);
  const [activeColors, setActiveColors] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState(5000);
  const [sort, setSort] = useState("featured");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const title = getCategoryTitle(slug);

  const products = useMemo(() => {
    const filtered = productsForCategory(slug).filter((product) => {
      const matchesQuery = !query || `${product.name} ${product.color} ${product.label}`.toLowerCase().includes(query.toLowerCase());
      const matchesFit = activeFits.length === 0 || activeFits.includes(product.fit);
      const matchesSize = activeSizes.length === 0 || activeSizes.some((size) => product.sizes.includes(size));
      const matchesColor = activeColors.length === 0 || activeColors.includes(product.color);
      return matchesQuery && matchesFit && matchesSize && matchesColor && product.price <= maxPrice;
    });
    if (sort === "price-low") return [...filtered].sort((a, b) => a.price - b.price);
    if (sort === "price-high") return [...filtered].sort((a, b) => b.price - a.price);
    return filtered;
  }, [activeColors, activeFits, activeSizes, maxPrice, query, slug, sort]);

  const availableColors = Array.from(new Set(productsForCategory(slug).map((product) => product.color)));

  function toggleFilter(values: string[], setValues: (next: string[]) => void, value: string) {
    setValues(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
  }

  function clearFilters() {
    setQuery("");
    setActiveFits([]);
    setActiveSizes([]);
    setActiveColors([]);
    setMaxPrice(5000);
  }

  return <main className="listing-page">
    <div className="breadcrumbs section-shell"><Link href="/">Home</Link><span>/</span><span>{title}</span></div>
    <div className="listing-title section-shell"><div><p className="eyebrow">FORM/01 collection</p><h1>{title}</h1><p>Browse by cut, wash, and size. Use the Fit Engine if you want a starting point.</p></div><span className="listing-count">{products.length} pieces</span></div>
    <div className="listing-toolbar section-shell">
      <button type="button" className="filter-toggle" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen}><Filter size={15} /> Filters <ChevronDown size={14} className={filtersOpen ? "turned" : ""} /></button>
      <div className="listing-search"><input type="search" placeholder={`Search ${title.toLowerCase()}`} aria-label={`Search ${title}`} value={query} onChange={(event) => setQuery(event.currentTarget.value)} />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={14} /></button>}</div>
      <label className="sort-select"><ArrowDownWideNarrow size={14} /><span>Sort:</span><select value={sort} onChange={(event) => setSort(event.currentTarget.value)} aria-label="Sort products"><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select></label>
    </div>
    <div className="listing-layout section-shell">
      <aside className={filtersOpen ? "filter-sidebar is-open" : "filter-sidebar"} aria-label="Product filters">
        <div className="filter-group"><h2>Category</h2>{categoryLinks.map(([label, href]) => <Link className={href === `/${slug}` ? "filter-category active" : "filter-category"} href={href} key={href}><i />{label}</Link>)}</div>
        <div className="filter-group"><h2>Fit</h2>{fitFilters.map((fit) => <label className="filter-check" key={fit}><input type="checkbox" checked={activeFits.includes(fit)} onChange={() => toggleFilter(activeFits, setActiveFits, fit)} /><span>{fit[0].toUpperCase() + fit.slice(1)}</span></label>)}</div>
        <div className="filter-group"><h2>Size</h2><div className="size-filter-grid">{sizes.map((size) => <button type="button" key={size} className={activeSizes.includes(size) ? "active" : ""} onClick={() => toggleFilter(activeSizes, setActiveSizes, size)} aria-pressed={activeSizes.includes(size)}>{size}</button>)}</div></div>
        <div className="filter-group"><h2>Color</h2><div className="color-filter-list">{availableColors.map((color) => {
          const product = productsForCategory(slug).find((item) => item.color === color);
          const active = activeColors.includes(color);
          return <button type="button" className={active ? "active" : ""} key={color} onClick={() => toggleFilter(activeColors, setActiveColors, color)} aria-pressed={active}><i style={{ "--swatch-color": product?.colorHex ?? "#777" } as React.CSSProperties} />{color}</button>;
        })}</div></div>
        <div className="filter-group"><h2>Price <span>Up to ₹{maxPrice.toLocaleString("en-IN")}</span></h2><input className="price-range" type="range" min="1000" max="5000" step="100" value={maxPrice} onChange={(event) => setMaxPrice(Number(event.currentTarget.value))} aria-label="Maximum price" /><div className="range-captions"><span>₹1,000</span><span>₹5,000</span></div></div>
        {(query || activeFits.length > 0 || activeSizes.length > 0 || activeColors.length > 0 || maxPrice < 5000) && <button type="button" className="clear-filters" onClick={clearFilters}>Clear all filters</button>}
      </aside>
      <section className="listing-results" aria-label={`${title} products`}>
        <div className="listing-results-head"><span>Showing {products.length} {products.length === 1 ? "piece" : "pieces"}</span><button type="button" onClick={() => setFiltersOpen((open) => !open)}><Filter size={14} /> Filter</button></div>
        {products.length > 0 ? <div className="product-grid listing-product-grid">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div> : <div className="empty-results"><p className="eyebrow">No matches just yet</p><h2>Try a different filter.</h2><p>Clear a few filters and see what else feels right.</p><button className="button-dark" type="button" onClick={clearFilters}>Clear filters <X size={15} /></button></div>}
      </section>
    </div>
  </main>;
}
