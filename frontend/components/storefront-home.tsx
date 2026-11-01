import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, MoveRight } from "lucide-react";

import CampaignHero from "@/components/campaign-hero";
import FirstOrderOffer from "@/components/first-order-offer";
import ProductCard from "@/components/product-card";
import { categories, storeProducts } from "@/lib/store-data";

export default function StorefrontHome() {
  return <main className="store-home">
    <div className="home-intro"><FirstOrderOffer /><CampaignHero /></div>

    <section className="home-section category-section section-shell" aria-labelledby="category-title">
      <div className="section-heading"><div><h2 id="category-title">Shop by category</h2><p>Explore everyday fits across denim and more.</p></div><Link href="/men" className="text-link">Explore all <ArrowUpRight size={15} /></Link></div>
      <div className="category-grid">
        {categories.map((category) => <Link href={`/${category.slug}`} className="category-card" key={category.slug}>
          <div className="category-card-image"><Image src={category.image} alt={category.imageAlt} fill sizes="(max-width: 700px) 50vw, 25vw" /></div>
          <div className="category-card-footer"><div><h3>{category.name}</h3><p>{category.description}</p></div><span><MoveRight size={16} /></span></div>
        </Link>)}
      </div>
    </section>

    <section className="fit-promo" aria-labelledby="fit-promo-title">
      <div className="fit-promo-copy">
        <p className="eyebrow">Fit Guide</p>
        <h2 id="fit-promo-title">A good place<br />to start.</h2>
        <p>Choose a shape you like, then share what matters most in the fit. We&apos;ll suggest a starting point. Measurements are optional if you&apos;d like a made-to-measure quote.</p>
        <Link href="/fit-engine" className="button-dark">Find your fit <ArrowRight size={16} /></Link>
        <small className="fit-promo-note">Measurements are optional</small>
      </div>
      <div className="fit-promo-image"><Image src="/kora-fit-model.jpg" alt="Front view of a model in indigo jeans" fill sizes="(max-width: 760px) 100vw, 50vw" /></div>
      <div className="fit-promo-index">KORA FIT / 001</div>
    </section>

    <section className="home-section recommendation-section section-shell" aria-labelledby="recommended-title">
      <div className="section-heading"><div><p className="eyebrow">Start with a shape</p><h2 id="recommended-title">A few fits to explore</h2><p>Straight, relaxed and wide cuts across different washes.</p></div><Link href="/jeans" className="text-link">Shop all jeans <ArrowUpRight size={15} /></Link></div>
      <div className="product-grid home-product-grid">{storeProducts.slice(0, 6).map((product) => <ProductCard key={product.id} product={product} compact />)}</div>
    </section>

    <section className="editorial-band" aria-labelledby="editorial-title">
      <div className="editorial-photo"><Image src="/kora-story-studio.jpg" alt="A woman wearing indigo jeans in a bright denim studio" fill sizes="(max-width: 900px) 100vw, 50vw" /></div>
      <div className="editorial-copy"><p className="eyebrow">Why KORA</p><h2 id="editorial-title">A more<br />personal fit.</h2><p>I spent a lot of time looking for jeans that felt right. KORA grew from wanting a calmer, clearer way to find a fit—with considered ready fits, helpful guidance, and made-to-measure when you want something more personal.</p><Link href="/fit-engine" className="button-dark">Find your fit <ArrowRight size={15} /></Link></div>
    </section>
  </main>;
}
