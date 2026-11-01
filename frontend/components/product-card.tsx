"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart } from "lucide-react";

import { useAuth } from "@/components/auth-context";
import { formatPrice } from "@/lib/catalog";
import type { StoreModel, StoreProduct } from "@/lib/store-data";
import { useStore } from "@/components/store-context";

export default function ProductCard({ product, compact = false, model }: { product: StoreProduct; compact?: boolean; model?: StoreModel }) {
  const { isFavorite, toggleFavorite, storeLoading, storeError } = useStore();
  const { user } = useAuth();
  const favorite = isFavorite(product.id);
  const modelView = model ? product.modelViews?.[model] : undefined;
  const productImage = modelView?.images[0] ?? product.image;
  const productAlt = modelView?.alt ?? product.alt;
  const productHref = `/product/${product.slug}${model ? `?model=${model.toLowerCase()}` : ""}`;

  return <article className={compact ? "product-card compact" : "product-card"}>
    <div className="product-card-media">
      <Link href={productHref} aria-label={`View ${product.name}`}>
        <Image src={productImage} alt={productAlt} fill className={product.imageFit === "contain" ? "product-image-contain" : undefined} sizes="(max-width: 620px) 50vw, (max-width: 1000px) 33vw, 24vw" />
      </Link>
      {user && !storeLoading && !storeError && <button type="button" className={favorite ? "favorite-button is-favorite" : "favorite-button"} onClick={() => void toggleFavorite(product.id)} aria-pressed={favorite} aria-label={favorite ? `Remove ${product.name} from saved items` : `Save ${product.name}`}>
        <Heart size={16} fill={favorite ? "currentColor" : "none"} strokeWidth={1.7} />
      </button>}
    </div>
    <Link href={productHref} className="product-card-copy">
      <div className="product-card-title-row"><strong>{product.name}</strong><b>{formatPrice(product.price)}</b></div>
      <span>{product.color} · {product.label}</span>
    </Link>
  </article>;
}
