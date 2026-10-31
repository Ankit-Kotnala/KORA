"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart } from "lucide-react";

import { useAuth } from "@/components/auth-context";
import { formatPrice } from "@/lib/catalog";
import type { StoreProduct } from "@/lib/store-data";
import { useStore } from "@/components/store-context";

export default function ProductCard({ product, compact = false }: { product: StoreProduct; compact?: boolean }) {
  const { isFavorite, toggleFavorite } = useStore();
  const { user } = useAuth();
  const favorite = isFavorite(product.id);

  return <article className={compact ? "product-card compact" : "product-card"}>
    <div className="product-card-media">
      <Link href={`/product/${product.slug}`} aria-label={`View ${product.name}`}>
        <Image src={product.image} alt={product.alt} fill sizes="(max-width: 620px) 50vw, (max-width: 1000px) 33vw, 24vw" />
      </Link>
      {user && <button type="button" className={favorite ? "favorite-button is-favorite" : "favorite-button"} onClick={() => toggleFavorite(product.id)} aria-pressed={favorite} aria-label={favorite ? `Remove ${product.name} from saved items` : `Save ${product.name}`}>
        <Heart size={16} fill={favorite ? "currentColor" : "none"} strokeWidth={1.7} />
      </button>}
    </div>
    <Link href={`/product/${product.slug}`} className="product-card-copy">
      <div className="product-card-title-row"><strong>{product.name}</strong><b>{formatPrice(product.price)}</b></div>
      <span>{product.color} · {product.label}</span>
    </Link>
  </article>;
}
