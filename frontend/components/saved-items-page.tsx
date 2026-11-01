"use client";

import Link from "next/link";
import { ArrowRight, Heart } from "lucide-react";

import { useAuth } from "@/components/auth-context";
import ProductCard from "@/components/product-card";
import { useStore } from "@/components/store-context";
import { storeProducts } from "@/lib/store-data";

export default function SavedItemsPage() {
  const { user, authLoading, openAuthDialog } = useAuth();
  const { favorites, storeLoading, storeError, retryStore } = useStore();
  const products = storeProducts.filter((product) => favorites.includes(product.id));

  if (authLoading) return <main className="saved-page section-shell"><div className="saved-empty" role="status">Checking your account…</div></main>;

  if (!user) return <main className="saved-page section-shell">
    <div className="breadcrumbs"><Link href="/">Home</Link><span>/</span><span>Saved items</span></div>
    <div className="saved-empty"><Heart size={25} strokeWidth={1.3} /><h2>Sign in to see your saved pairs.</h2><p>Your wishlist is available when you&apos;re signed in.</p><button type="button" className="button-dark" onClick={() => openAuthDialog()}>Sign in <ArrowRight size={15} /></button></div>
  </main>;

  if (storeLoading) return <main className="saved-page section-shell"><div className="saved-empty" role="status">Loading your saved pairs…</div></main>;

  if (storeError) return <main className="saved-page section-shell"><div className="saved-empty"><p role="alert">{storeError}</p><button type="button" className="button-dark" onClick={retryStore}>Try again</button></div></main>;

  return <main className="saved-page section-shell">
    <div className="breadcrumbs"><Link href="/">Home</Link><span>/</span><span>Saved items</span></div>
    <div className="listing-title"><div><p className="eyebrow">Your list</p><h1>Saved for later.</h1><p>Good fits worth keeping close.</p></div><span className="listing-count">{products.length} saved</span></div>
    {products.length ? <div className="product-grid saved-product-grid">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div> : <div className="saved-empty"><Heart size={25} strokeWidth={1.3} /><h2>Nothing saved yet.</h2><p>Tap the heart on anything you like and it’ll be here when you get back.</p><Link href="/jeans" className="button-dark">Explore jeans <ArrowRight size={15} /></Link></div>}
  </main>;
}
