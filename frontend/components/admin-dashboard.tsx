"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import { useAuth } from "@/components/auth-context";
import { getAdminOverview, saveOperationsDiscount, saveOperationsProduct, type AdminOverview, type OperationsDiscount, type OperationsProduct } from "@/lib/api";

type ProductForm = Omit<OperationsProduct, "pricePaise" | "variants"> & { price: string; stock: string };
type DiscountForm = Omit<OperationsDiscount, "percentOff" | "maxRedemptions" | "startsAt" | "endsAt"> & { percentOff: string; maxRedemptions: string; startsAt: string; endsAt: string };

const emptyProduct: ProductForm = { productId: "", name: "", category: "Jeans", description: "", price: "", stock: "", supplier: "", qualityStatus: "pending", qualityNotes: "" };
const emptyDiscount: DiscountForm = { code: "KORA20", percentOff: "20", firstOrderOnly: true, oncePerCustomer: true, maxRedemptions: "", startsAt: "", endsAt: "", enabled: false };

function productForm(product: OperationsProduct): ProductForm {
  return { ...product, price: (product.pricePaise / 100).toFixed(2), stock: product.variants.map(({ size, stock }) => `${size}:${stock}`).join(", ") };
}

function discountForm(discount: OperationsDiscount): DiscountForm {
  return { ...discount, percentOff: String(discount.percentOff), maxRedemptions: discount.maxRedemptions === null ? "" : String(discount.maxRedemptions), startsAt: discount.startsAt?.slice(0, 10) ?? "", endsAt: discount.endsAt?.slice(0, 10) ?? "" };
}

export default function AdminDashboard() {
  const { user, authLoading, openAuthDialog } = useAuth();
  if (authLoading) return <main className="admin-page section-shell"><p role="status">Checking your account…</p></main>;
  if (!user) return <main className="admin-page section-shell"><h1>Store administration</h1><p>Sign in with an administrator account.</p><button className="button-dark" type="button" onClick={() => openAuthDialog()}>Sign in</button></main>;
  return <AdminPanel key={user.id} />;
}

function AdminPanel() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [product, setProduct] = useState<ProductForm>(emptyProduct);
  const [discount, setDiscount] = useState<DiscountForm>(emptyDiscount);

  const refresh = useCallback(async () => {
    try {
      const result = await getAdminOverview();
      setOverview(result);
      setError(null);
    } catch (caught) {
      setOverview(null);
      setError(caught instanceof Error ? caught.message : "Administration is unavailable.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    getAdminOverview().then((result) => {
      if (active) setOverview(result);
    }).catch((caught: unknown) => {
      if (active) setError(caught instanceof Error ? caught.message : "Administration is unavailable.");
    });
    return () => { active = false; };
  }, []);

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const price = Number(product.price);
    const parts = product.stock.split(",").map((part) => part.trim()).filter(Boolean);
    const variants = parts.map((part) => {
      const match = /^([^:,]+):\s*(\d+)$/.exec(part);
      return match ? { size: match[1].trim(), stock: Number(match[2]) } : null;
    });
    if (!product.price || !Number.isFinite(price) || price < 0 || !variants.length || variants.some((variant) => !variant)) {
      setError("Enter a price and stock in the format 28:10, 30:5.");
      return;
    }
    setBusy(true); setError(null); setMessage(null);
    try {
      await saveOperationsProduct({ productId: product.productId, name: product.name, category: product.category, description: product.description, pricePaise: Math.round(price * 100), variants: variants as OperationsProduct["variants"], supplier: product.supplier, qualityStatus: product.qualityStatus, qualityNotes: product.qualityNotes });
      setMessage("Product saved for setup.");
      setProduct(emptyProduct);
      await refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Couldn’t save the product."); }
    finally { setBusy(false); }
  }

  async function saveDiscount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(null); setMessage(null);
    try {
      await saveOperationsDiscount({ ...discount, code: discount.code.trim().toUpperCase(), percentOff: Number(discount.percentOff), maxRedemptions: discount.maxRedemptions ? Number(discount.maxRedemptions) : null, startsAt: discount.startsAt ? new Date(`${discount.startsAt}T00:00:00.000Z`).toISOString() : null, endsAt: discount.endsAt ? new Date(`${discount.endsAt}T23:59:59.999Z`).toISOString() : null });
      setMessage("Coupon settings saved. Enabled codes can now be used at checkout.");
      await refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Couldn’t save the discount."); }
    finally { setBusy(false); }
  }

  if (!overview) return <main className="admin-page section-shell"><h1>Store administration</h1><p role={error ? "alert" : "status"}>{error ?? "Loading…"}</p></main>;

  return <main className="admin-page section-shell">
    <p className="eyebrow">KORA / OPERATIONS</p><h1>Store setup.</h1>
    <p>Manage product availability and active coupon codes. Checkout checks stock and discount rules before confirming an order.</p>
    {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="admin-message" role="status">{message}</p>}
    <div className="admin-grid"><section className="admin-section"><h2>Products &amp; stock</h2><p>Choose a saved product to edit it. Stock is recorded per size.</p>
      {overview.products.length > 0 && <div className="admin-records">{overview.products.map((item) => <button type="button" key={item.productId} onClick={() => { setProduct(productForm(item)); setMessage(null); }}>{item.name} <small>{item.productId}</small></button>)}</div>}
      <form className="admin-form" onSubmit={saveProduct}>
        <label>Product ID<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={product.productId} onChange={(e) => setProduct({ ...product, productId: e.target.value })} placeholder="straight-blue" /></label>
        <label>Product name<input required maxLength={120} value={product.name} onChange={(e) => setProduct({ ...product, name: e.target.value })} /></label>
        <label>Category<select value={product.category} onChange={(e) => setProduct({ ...product, category: e.target.value as OperationsProduct["category"] })}>{["Jeans", "Trousers", "Chinos", "Shorts"].map((category) => <option key={category}>{category}</option>)}</select></label>
        <label>Price (₹)<input type="number" min="0" step="0.01" required value={product.price} onChange={(e) => setProduct({ ...product, price: e.target.value })} /></label>
        <label>Sizes and stock<input required value={product.stock} onChange={(e) => setProduct({ ...product, stock: e.target.value })} placeholder="28:10, 30:5, 32:8" /><small>Enter each size followed by a colon and the quantity.</small></label>
        <label>Supplier<input value={product.supplier} maxLength={200} onChange={(e) => setProduct({ ...product, supplier: e.target.value })} /></label>
        <label>Quality check<select value={product.qualityStatus} onChange={(e) => setProduct({ ...product, qualityStatus: e.target.value as OperationsProduct["qualityStatus"] })}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></label>
        <label>Description<textarea value={product.description} maxLength={2000} onChange={(e) => setProduct({ ...product, description: e.target.value })} /></label>
        <label>Quality notes<textarea value={product.qualityNotes} maxLength={2000} onChange={(e) => setProduct({ ...product, qualityNotes: e.target.value })} /></label>
        <div className="admin-actions"><button className="button-dark" disabled={busy}>Save product</button><button type="button" className="button-light" onClick={() => setProduct(emptyProduct)}>Clear</button></div>
      </form>
    </section><section className="admin-section"><h2>Discount settings</h2><p>Enabled, active codes can be applied during checkout. Disabled, expired, exhausted or previously used codes are declined.</p>
      {overview.discounts.length > 0 && <div className="admin-records">{overview.discounts.map((item) => <button type="button" key={item.code} onClick={() => setDiscount(discountForm(item))}>{item.code} <small>{item.percentOff}%</small></button>)}</div>}
      <form className="admin-form" onSubmit={saveDiscount}>
        <label>Code<input required pattern="[A-Za-z0-9_-]{2,40}" value={discount.code} onChange={(e) => setDiscount({ ...discount, code: e.target.value })} /></label>
        <label>Percentage off<input required type="number" min="1" max="100" step="1" value={discount.percentOff} onChange={(e) => setDiscount({ ...discount, percentOff: e.target.value })} /></label>
        <label>Maximum total redemptions<input type="number" min="1" step="1" value={discount.maxRedemptions} onChange={(e) => setDiscount({ ...discount, maxRedemptions: e.target.value })} /><small>Leave empty for no fixed limit.</small></label>
        <label>Start date (UTC)<input type="date" value={discount.startsAt} onChange={(e) => setDiscount({ ...discount, startsAt: e.target.value })} /></label>
        <label>End date (UTC)<input type="date" value={discount.endsAt} onChange={(e) => setDiscount({ ...discount, endsAt: e.target.value })} /></label>
        <label className="admin-check"><input type="checkbox" checked={discount.firstOrderOnly} onChange={(e) => setDiscount({ ...discount, firstOrderOnly: e.target.checked })} /> First paid order only</label>
        <label className="admin-check"><input type="checkbox" checked={discount.oncePerCustomer} onChange={(e) => setDiscount({ ...discount, oncePerCustomer: e.target.checked })} /> Once per customer</label>
        <label className="admin-check"><input type="checkbox" checked={discount.enabled} onChange={(e) => setDiscount({ ...discount, enabled: e.target.checked })} /> Mark ready for activation</label>
        <button className="button-dark" disabled={busy}>Save discount</button>
      </form>
    </section></div>
    <section className="admin-section"><h2>Custom quotes</h2><p>Recent quotes and the measurements submitted with them.</p>{overview.quotes.length === 0 ? <p>No quotes yet.</p> : <div className="admin-quotes">{overview.quotes.map((quote) => <article key={quote.quoteId}><strong>{quote.customer?.name ?? "Customer"} · {quote.fit}</strong><span>{quote.customer?.email}</span><span>Waist {quote.measurements.waist} · Seat {quote.measurements.seat} · Thigh {quote.measurements.thigh} · Inside leg {quote.measurements.inseam} in</span><small>₹{(quote.pricePaise / 100).toFixed(2)} · {new Date(quote.createdAt).toLocaleDateString("en-IN")}</small></article>)}</div>}</section>
  </main>;
}
