"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowDownWideNarrow, ChevronDown, Filter, X } from "lucide-react";

import ProductCard from "@/components/product-card";
import { categories, getCategoryTitle, productsForCategory, type StoreCategorySlug, type StoreModel } from "@/lib/store-data";

const fitOrder = ["straight", "relaxed", "wide"] as const;
const modelOrder: StoreModel[] = ["Women", "Men"];

export default function CategoryPage(props: { slug: StoreCategorySlug; initialQuery?: string }) {
  const initialQuery = props.initialQuery ?? "";
  return <CategoryPageContent key={`${props.slug}:${initialQuery}`} slug={props.slug} initialQuery={initialQuery} />;
}

function CategoryPageContent({ slug, initialQuery }: { slug: StoreCategorySlug; initialQuery: string }) {
  const categoryProducts = useMemo(() => productsForCategory(slug), [slug]);
  const rawMinPrice = categoryProducts.length ? Math.min(...categoryProducts.map((product) => product.price)) : 0;
  const rawMaxPrice = categoryProducts.length ? Math.max(...categoryProducts.map((product) => product.price)) : 100;
  const minPrice = Math.floor(rawMinPrice / 100) * 100;
  const maxPriceLimit = Math.max(Math.ceil(rawMaxPrice / 100) * 100, minPrice + 100);
  const availableFits = fitOrder.filter((fit) => categoryProducts.some((product) => product.fit === fit));
  const availableSizes = Array.from(new Set(categoryProducts.flatMap((product) => product.sizes))).sort((a, b) => Number(a) - Number(b));
  const availableColors = Array.from(new Set(categoryProducts.map((product) => product.color)));
  const availableModels = slug === "men" || slug === "women"
    ? []
    : modelOrder.filter((model) => categoryProducts.some((product) => product.department === model || product.modelViews?.[model]));

  const [query, setQuery] = useState(initialQuery);
  const [activeFits, setActiveFits] = useState<string[]>([]);
  const [activeSizes, setActiveSizes] = useState<string[]>([]);
  const [activeColors, setActiveColors] = useState<string[]>([]);
  const [activeModel, setActiveModel] = useState<StoreModel | "all">("all");
  const [maxPrice, setMaxPrice] = useState(maxPriceLimit);
  const [sort, setSort] = useState("featured");
  const [filtersOpen, setFiltersOpen] = useState(true);
  const title = getCategoryTitle(slug);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 700px)");
    const syncViewport = () => setFiltersOpen(!media.matches);
    syncViewport();
    media.addEventListener("change", syncViewport);
    return () => media.removeEventListener("change", syncViewport);
  }, []);

  const products = useMemo(() => {
    const filtered = categoryProducts.filter((product) => {
      const matchesQuery = !query || `${product.name} ${product.color} ${product.label} ${product.category} ${product.department}`.toLowerCase().includes(query.toLowerCase());
      const matchesFit = activeFits.length === 0 || activeFits.includes(product.fit);
      const matchesSize = activeSizes.length === 0 || activeSizes.some((size) => product.sizes.includes(size));
      const matchesColor = activeColors.length === 0 || activeColors.includes(product.color);
      const matchesModel = activeModel === "all" || product.department === activeModel || Boolean(product.modelViews?.[activeModel]);
      return matchesQuery && matchesFit && matchesSize && matchesColor && matchesModel && product.price <= maxPrice;
    });
    if (sort === "price-low") return [...filtered].sort((a, b) => a.price - b.price);
    if (sort === "price-high") return [...filtered].sort((a, b) => b.price - a.price);
    return filtered;
  }, [activeColors, activeFits, activeModel, activeSizes, categoryProducts, maxPrice, query, sort]);

  const activeFilterCount = activeFits.length + activeSizes.length + activeColors.length + (activeModel === "all" ? 0 : 1) + (query ? 1 : 0) + (maxPrice < maxPriceLimit ? 1 : 0);

  function toggleFilter(values: string[], setValues: (next: string[]) => void, value: string) {
    setValues(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
  }

  function toggleFilters() {
    setFiltersOpen((open) => !open);
  }

  function clearFilters() {
    setQuery("");
    setActiveFits([]);
    setActiveSizes([]);
    setActiveColors([]);
    setActiveModel("all");
    setMaxPrice(maxPriceLimit);
    setSort("featured");
  }

  return <main className="listing-page">
    <div className="breadcrumbs section-shell"><Link href="/">Home</Link><span>/</span><span>{title}</span></div>
    <div className="listing-title section-shell"><div><p className="eyebrow">KORA collection</p><h1>{title}</h1><p>Browse by cut, wash, and size. Use the Fit Guide if you want a starting point.</p></div><span className="listing-count">{products.length} pieces</span></div>
    <div className="listing-toolbar section-shell">
      <button type="button" className="filter-toggle" onClick={toggleFilters} aria-label={filtersOpen ? "Hide filters" : "Show filters"} aria-expanded={filtersOpen} aria-controls="category-filter-panel"><Filter size={17} /> Filters {activeFilterCount > 0 && <span className="filter-active-count">{activeFilterCount}</span>} <ChevronDown size={15} className={filtersOpen ? "turned" : ""} /></button>
      <div className="listing-search"><input type="search" placeholder={`Search ${title.toLowerCase()}`} aria-label={`Search ${title}`} value={query} onChange={(event) => setQuery(event.currentTarget.value)} />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={14} /></button>}</div>
      <label className="sort-select"><ArrowDownWideNarrow size={14} /><span>Sort:</span><select value={sort} onChange={(event) => setSort(event.currentTarget.value)} aria-label="Sort products"><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select></label>
    </div>
    <div className={`listing-layout section-shell${filtersOpen ? "" : " filters-hidden"}`}>
      <aside id="category-filter-panel" className={`filter-sidebar${filtersOpen ? " is-open" : " is-hidden"}`} aria-label="Product filters" aria-hidden={!filtersOpen}>
        <div className="filter-group"><h2>Category</h2>{categories.map((category) => <Link className={category.slug === slug ? "filter-category active" : "filter-category"} href={`/${category.slug}`} key={category.slug}><i />{category.name}</Link>)}</div>
        {availableModels.length > 1 && <div className="filter-group"><h2>Model</h2><div className="model-filter-options" role="group" aria-label="Filter by model view"><button type="button" className={activeModel === "all" ? "active" : ""} onClick={() => setActiveModel("all")} aria-pressed={activeModel === "all"}>All</button>{availableModels.map((model) => <button type="button" key={model} className={activeModel === model ? "active" : ""} onClick={() => setActiveModel(model)} aria-pressed={activeModel === model}>{model}</button>)}</div></div>}
        {availableFits.length > 0 && <div className="filter-group"><h2>Fit</h2>{availableFits.map((fit) => <label className="filter-check" key={fit}><input type="checkbox" checked={activeFits.includes(fit)} onChange={() => toggleFilter(activeFits, setActiveFits, fit)} /><span>{fit[0].toUpperCase() + fit.slice(1)}</span></label>)}</div>}
        {availableSizes.length > 0 && <div className="filter-group"><h2>Size</h2><div className="size-filter-grid">{availableSizes.map((size) => <button type="button" key={size} className={activeSizes.includes(size) ? "active" : ""} onClick={() => toggleFilter(activeSizes, setActiveSizes, size)} aria-pressed={activeSizes.includes(size)}>{size}</button>)}</div></div>}
        {availableColors.length > 0 && <div className="filter-group"><h2>Color</h2><div className="color-filter-list">{availableColors.map((color) => {
          const product = categoryProducts.find((item) => item.color === color);
          const active = activeColors.includes(color);
          return <button type="button" className={active ? "active" : ""} key={color} onClick={() => toggleFilter(activeColors, setActiveColors, color)} aria-pressed={active}><i style={{ "--swatch-color": product?.colorHex ?? "#777" } as React.CSSProperties} />{color}</button>;
        })}</div></div>}
        {categoryProducts.length > 0 && <div className="filter-group"><h2>Price <span>Up to ₹{maxPrice.toLocaleString("en-IN")}</span></h2><input className="price-range" type="range" min={minPrice} max={maxPriceLimit} step="100" value={maxPrice} onChange={(event) => setMaxPrice(Number(event.currentTarget.value))} aria-label="Maximum price" /><div className="range-captions"><span>₹{minPrice.toLocaleString("en-IN")}</span><span>₹{maxPriceLimit.toLocaleString("en-IN")}</span></div></div>}
        {activeFilterCount > 0 && <button type="button" className="clear-filters" onClick={clearFilters}>Clear all filters</button>}
      </aside>
      <section className="listing-results" aria-label={`${title} products`}>
        <div className="listing-results-head"><span>Showing {products.length} {products.length === 1 ? "piece" : "pieces"}</span><button type="button" onClick={toggleFilters} aria-label={filtersOpen ? "Hide filters" : "Show filters"} aria-expanded={filtersOpen} aria-controls="category-filter-panel"><Filter size={16} /> Filters {activeFilterCount > 0 && <span className="filter-active-count">{activeFilterCount}</span>}</button></div>
        {products.length > 0 ? <div className="product-grid listing-product-grid">{products.map((product) => <ProductCard key={product.id} product={product} model={activeModel === "all" ? undefined : activeModel} />)}</div> : <div className="empty-results"><p className="eyebrow">No matches just yet</p><h2>Try a different filter.</h2><p>Clear a few filters and see what else feels right.</p><button className="button-dark" type="button" onClick={clearFilters}>Clear filters <X size={15} /></button></div>}
      </section>
    </div>
  </main>;
}
