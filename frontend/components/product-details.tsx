"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, Heart, X } from "lucide-react";

import { useAuth } from "@/components/auth-context";
import ProductCard from "@/components/product-card";
import { useStore } from "@/components/store-context";
import { formatPrice } from "@/lib/catalog";
import { storeProducts, type StoreModel, type StoreProduct } from "@/lib/store-data";

const modelOrder: StoreModel[] = ["Women", "Men"];

export default function ProductDetails(props: { product: StoreProduct; initialModel?: StoreModel }) {
  return <ProductDetailsContent key={`${props.product.id}:${props.initialModel ?? ""}`} {...props} />;
}

function ProductDetailsContent({ product, initialModel }: { product: StoreProduct; initialModel?: StoreModel }) {
  const [activeImage, setActiveImage] = useState(0);
  const [selectedModel, setSelectedModel] = useState<StoreModel>(initialModel && product.modelViews?.[initialModel] ? initialModel : product.department);
  const [selectedSize, setSelectedSize] = useState("");
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState("Details");
  const [pendingAdd, setPendingAdd] = useState(false);
  const pendingAddInFlight = useRef(false);
  const { user, authLoading, openAuthDialog } = useAuth();
  const { addToBag, isFavorite, toggleFavorite, setBagOpen, showToast, storeLoading, storeError } = useStore();
  const favorite = isFavorite(product.id);
  const relatedProducts = storeProducts.filter((item) => item.category === product.category && item.id !== product.id).slice(0, 4);
  const availableModels = modelOrder.filter((model) => Boolean(product.modelViews?.[model]));
  const activeModelView = product.modelViews?.[selectedModel];
  const activeImages = activeModelView?.images ?? product.images;
  const activeImageAlt = activeModelView?.alt ?? product.alt;

  const addProduct = useCallback(async () => {
    if (!selectedSize) {
      showToast("Choose your size to add this pair.");
      return;
    }
    if (await addToBag(product, selectedSize)) setBagOpen(true);
  }, [selectedSize, showToast, addToBag, product, setBagOpen]);

  useEffect(() => {
    if (!pendingAdd || !user || storeLoading || storeError || pendingAddInFlight.current) return;
    pendingAddInFlight.current = true;
    void addProduct().finally(() => {
      pendingAddInFlight.current = false;
      setPendingAdd(false);
    });
  }, [pendingAdd, user, storeLoading, storeError, addProduct]);

  return <main className="product-page section-shell">
    <div className="breadcrumbs"><Link href="/">Home</Link><span>/</span><Link href={`/${product.category.toLowerCase()}`}>{product.category}</Link><span>/</span><span>{product.name}</span></div>
    <div className={activeImages.length > 1 ? "product-detail-layout has-gallery" : "product-detail-layout single-image"}>
      {activeImages.length > 1 && <div className="product-thumbnails" aria-label={`${selectedModel} model images`}>{activeImages.map((image, index) => <button type="button" className={activeImage === index ? "active" : ""} key={`${image}-${index}`} onClick={() => setActiveImage(index)} aria-label={`View ${selectedModel} model image ${index + 1}`} aria-pressed={activeImage === index}><Image src={image} alt="" fill sizes="72px" /></button>)}</div>}
      <div className="product-detail-image"><Image src={activeImages[activeImage] ?? activeImages[0]} alt={activeImageAlt} fill className={product.imageFit === "contain" ? "product-image-contain" : undefined} loading="eager" fetchPriority="high" sizes="(max-width: 760px) 100vw, 45vw" /></div>
      <section className="product-detail-copy" aria-labelledby="product-title">
        <p className="eyebrow">{product.category} / {product.label}</p>
        <h1 id="product-title">{product.name}</h1>
        <div className="product-prices"><strong>{formatPrice(product.price)}</strong>{product.originalPrice && <del>{formatPrice(product.originalPrice)}</del>}{product.originalPrice && <span>Save {formatPrice(product.originalPrice - product.price)}</span>}</div>
        <p className="product-detail-description">{product.description}</p>

        {availableModels.length > 1 && <div className="model-view-control"><div className="product-choice-heading model-view-heading"><span>Model</span><strong>{selectedModel}</strong></div><div className="model-view-options" role="group" aria-label="Choose model view">{availableModels.map((model) => <button type="button" key={model} className={selectedModel === model ? "selected" : ""} onClick={() => { setSelectedModel(model); setActiveImage(0); }} aria-pressed={selectedModel === model}>{model}</button>)}</div><p>See this pair on different models.</p></div>}

        <div className="product-choice-heading"><span>Color</span><strong>{product.color}</strong></div>
        <div className="product-color-row"><button className="color-choice selected" style={{ "--swatch-color": product.colorHex } as React.CSSProperties} type="button" aria-label={product.color} aria-pressed="true"><Check size={12} /></button><span>{product.color}</span></div>

        <div className="product-choice-heading size-heading"><span>Choose size</span><button type="button" className="text-link" onClick={() => setSizeGuideOpen(true)}>Size guide <ArrowRight size={13} /></button></div>
        <div className="product-size-grid">{product.sizes.map((size) => <button type="button" key={size} className={selectedSize === size ? "selected" : ""} onClick={() => setSelectedSize(size)} aria-pressed={selectedSize === size}>{size}</button>)}</div>
        <p className="size-help">Use the size guide to compare your waist with a pair that already fits you.</p>

        {authLoading ? <button type="button" className="button-dark product-add-button" disabled>Checking account…</button> : <button type="button" className="button-dark product-add-button" onClick={() => {
          if (!selectedSize) {
            showToast("Choose your size to add this pair.");
            return;
          }
          if (user) void addProduct();
          else openAuthDialog({ onSuccess: () => setPendingAdd(true) });
        }}>{user ? "Add to bag" : "Sign in to add to bag"} <ArrowRight size={17} /></button>}
        {user && !storeLoading && !storeError && <button type="button" className={favorite ? "product-save saved" : "product-save"} onClick={() => void toggleFavorite(product.id)} aria-pressed={favorite}><Heart size={16} fill={favorite ? "currentColor" : "none"} />{favorite ? "Saved" : "Save for later"}</button>}

        <div className="product-accordions">{["Details", "Fit", "Care"].map((label) => <div className="product-accordion" key={label}><button type="button" onClick={() => setDetailsOpen(detailsOpen === label ? "" : label)} aria-expanded={detailsOpen === label}>{label}<ChevronDown size={15} className={detailsOpen === label ? "turned" : ""} /></button>{detailsOpen === label && <p>{label === "Details" ? product.description : label === "Fit" ? `This pair has a ${product.label.toLowerCase()} silhouette. Check the size guide for measurements before choosing.` : "Follow the care instructions on the garment label."}</p>}</div>)}</div>
      </section>
    </div>

    <section className="product-recommendations" aria-labelledby="complete-look-title"><div className="section-heading"><div><p className="eyebrow">Keep exploring</p><h2 id="complete-look-title">More in {product.category.toLowerCase()}</h2></div><Link href={`/${product.category.toLowerCase()}`} className="text-link">View all <ArrowRight size={14} /></Link></div><div className="product-grid">{relatedProducts.map((item) => <ProductCard key={item.id} product={item} compact />)}</div></section>

    {sizeGuideOpen && <div className="size-guide-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSizeGuideOpen(false); }}><section className="size-guide-dialog" role="dialog" aria-modal="true" aria-labelledby="size-guide-title"><button type="button" className="icon-button" onClick={() => setSizeGuideOpen(false)} aria-label="Close size guide"><X size={18} /></button><p className="eyebrow">Find your size</p><h2 id="size-guide-title">A quick guide.</h2><p>Use a pair of jeans that fits you well. Lay them flat and measure across the waistband. Double that number to estimate your waist size.</p><div className="size-guide-table"><div><strong>Label</strong><strong>Waist (in)</strong><strong>Waist (cm)</strong></div>{[["28", "28", "71"], ["30", "30", "76"], ["32", "32", "81"], ["34", "34", "86"], ["36", "36", "91"], ["38", "38", "97"]].map((row) => <div key={row[0]}>{row.map((value) => <span key={value}>{value}</span>)}</div>)}</div><button type="button" className="button-dark full-width" onClick={() => setSizeGuideOpen(false)}>Got it</button></section></div>}
  </main>;
}
