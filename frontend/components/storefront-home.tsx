import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, MoveRight } from "lucide-react";

import ProductCard from "@/components/product-card";
import { categories, storeProducts } from "@/lib/store-data";

export default function StorefrontHome() {
  return <main className="store-home">
    <section className="campaign-hero" aria-labelledby="home-title">
      <div className="campaign-hero-media"><Image src="/form01-campaign.jpg" alt="A man in relaxed dark denim sitting on stone steps" fill loading="eager" fetchPriority="high" sizes="(max-width: 700px) 100vw, 56vw" className="campaign-hero-image" /></div>
      <div className="campaign-hero-shade" />
      <div className="campaign-copy">
        <span className="hero-overline">FORM/01 · Denim, made personal</span>
        <h1 id="home-title">Find the fit<br />that feels right.</h1>
        <p>After trying store after store, I wanted a more thoughtful way to find jeans that feel right. FORM/01 brings clear ready fits and made-to-measure options into one place.</p>
        <Link href="/jeans" className="button-light">Shop now <ArrowRight size={16} /></Link>
      </div>
      <div className="hero-side-note"><span>Ready fits<br />Made to measure</span><i /></div>
      <div className="hero-pagination" aria-label="Campaign 1 of 3"><i className="active" /><i /><i /></div>
      <span className="hero-image-credit">A good fit, made easier.</span>
    </section>

    <section className="home-value-strip" aria-label="Why FORM/01">
      <div><span className="value-icon">◉</span><p><strong>Clear fit choices</strong><small>Straight, relaxed and wide</small></p></div>
      <div><span className="value-icon">⬡</span><p><strong>Fit guidance</strong><small>A helpful place to begin</small></p></div>
      <div><span className="value-icon">↻</span><p><strong>Made to measure</strong><small>A more personal fit</small></p></div>
      <div><span className="value-icon">◇</span><p><strong>Fit, made easier</strong><small>More room for your day</small></p></div>
    </section>

    <section className="home-section category-section section-shell" aria-labelledby="category-title">
      <div className="section-heading"><div><p className="eyebrow">The collection</p><h2 id="category-title">Shop by category</h2><p>Explore everyday fits across denim and more.</p></div><Link href="/men" className="text-link">Explore all <ArrowUpRight size={15} /></Link></div>
      <div className="category-grid">
        {categories.map((category) => <Link href={`/${category.slug}`} className="category-card" key={category.slug}>
          <div className="category-card-image"><Image src={category.image} alt={category.imageAlt} fill sizes="(max-width: 700px) 50vw, 25vw" /></div>
          <div className="category-card-footer"><div><h3>{category.name}</h3><p>{category.description}</p></div><span><MoveRight size={16} /></span></div>
        </Link>)}
      </div>
    </section>

    <section className="fit-promo" aria-labelledby="fit-promo-title">
      <div className="fit-promo-copy">
        <p className="eyebrow">Fit Engine</p>
        <h2 id="fit-promo-title">A good place<br />to start.</h2>
        <p>Choose a shape you like, then share what matters most in the fit. We&apos;ll suggest a starting point. Measurements are optional if you&apos;d like a made-to-measure quote.</p>
        <Link href="/fit-engine" className="button-dark">Find your fit <ArrowRight size={16} /></Link>
        <small className="fit-promo-note">Measurements are optional</small>
      </div>
      <div className="fit-promo-image"><Image src="/form01-fit-model.jpg" alt="Front view of a model in indigo jeans" fill sizes="(max-width: 760px) 100vw, 50vw" /></div>
      <div className="fit-promo-index">FORM FIT / 001</div>
    </section>

    <section className="home-section recommendation-section section-shell" aria-labelledby="recommended-title">
      <div className="section-heading"><div><p className="eyebrow">Start with a shape</p><h2 id="recommended-title">A few fits to explore</h2><p>Straight, relaxed and wide cuts across different washes.</p></div><Link href="/jeans" className="text-link">Shop all jeans <ArrowUpRight size={15} /></Link></div>
      <div className="product-grid home-product-grid">{storeProducts.slice(0, 6).map((product) => <ProductCard key={product.id} product={product} compact />)}</div>
    </section>

    <section className="editorial-band" aria-labelledby="editorial-title">
      <div className="editorial-photo"><Image src="/form01-campaign.jpg" alt="A closer look at relaxed denim and everyday movement" fill sizes="(max-width: 720px) 100vw, 55vw" /></div>
      <div className="editorial-copy"><p className="eyebrow">Why FORM/01</p><h2 id="editorial-title">A more<br />personal fit.</h2><p>I spent a lot of time looking for jeans that felt right. FORM/01 grew from wanting a calmer, clearer way to find a fit—with considered ready fits, helpful guidance, and made-to-measure when you want something more personal.</p><Link href="/jeans" className="button-light">Find your pair <ArrowRight size={15} /></Link></div>
      <span className="editorial-mark">FORM/01 — THE REASON WE STARTED</span>
    </section>
  </main>;
}
