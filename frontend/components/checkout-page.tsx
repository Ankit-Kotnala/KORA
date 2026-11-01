"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";

import { useAuth } from "@/components/auth-context";
import { useStore } from "@/components/store-context";
import { getCheckoutEstimate, type CheckoutEstimate } from "@/lib/api";

const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);

export default function CheckoutPage() {
  const { user, authLoading, openAuthDialog } = useAuth();
  const { cart, storeLoading, storeError, retryStore } = useStore();
  const [pincode, setPincode] = useState("");
  const [estimate, setEstimate] = useState<{ value: CheckoutEstimate; pincode: string; bag: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bag = JSON.stringify(cart.map((line) => [line.product.id, line.size, line.quantity]));
  const currentEstimate = estimate && estimate.pincode === pincode && estimate.bag === bag ? estimate.value : null;

  async function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setError(null); setEstimate(null);
    try {
      setEstimate({ value: await getCheckoutEstimate(pincode), pincode, bag });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn’t prepare your estimate.");
    } finally { setLoading(false); }
  }

  if (authLoading || (user && storeLoading)) return <main className="checkout-page section-shell"><p role="status">Loading your bag…</p></main>;
  if (!user) return <main className="checkout-page section-shell"><h1>Review your bag.</h1><p>Sign in to see your saved bag.</p><button className="button-dark" type="button" onClick={() => openAuthDialog()}>Sign in <ArrowRight size={15} /></button></main>;
  if (storeError) return <main className="checkout-page section-shell"><h1>Review your bag.</h1><p role="alert">{storeError}</p><button className="button-dark" type="button" onClick={retryStore}>Try again</button></main>;
  if (!cart.length) return <main className="checkout-page section-shell"><h1>Your bag is empty.</h1><Link href="/jeans" className="button-dark">Explore jeans <ArrowRight size={15} /></Link></main>;

  return <main className="checkout-page section-shell">
    <p className="eyebrow">YOUR BAG / DELIVERY</p><h1>Review your bag.</h1>
    <p>Enter your delivery PIN code to check availability and see an estimate.</p>
    <div className="checkout-layout"><section className="checkout-card"><h2>Delivery</h2><form onSubmit={calculate} className="checkout-form"><label htmlFor="delivery-pincode">Indian PIN code</label><div><input id="delivery-pincode" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" value={pincode} onChange={(event) => setPincode(event.currentTarget.value)} placeholder="6-digit PIN code" /><button className="button-dark" disabled={loading}>{loading ? "Checking…" : "Check estimate"}</button></div></form>{error && <p className="form-error" role="alert">{error}</p>}
      <p className="checkout-notice">Payment and order placement are not available yet.</p></section>
      <section className="checkout-card"><h2>Estimate</h2>{!currentEstimate ? <p>Check your PIN code to see confirmed prices, shipping and applicable tax.</p> : <><div className="checkout-lines">{currentEstimate.items.map((item) => <div key={`${item.productId}-${item.size}`}><span>{item.name}<small>Size {item.size} · Qty {item.quantity}</small></span><strong>{money(item.unitPricePaise * item.quantity)}</strong></div>)}</div><dl className="checkout-totals"><div><dt>Items</dt><dd>{money(currentEstimate.subtotalPaise)}</dd></div><div><dt>Shipping</dt><dd>{money(currentEstimate.shippingPaise)}</dd></div><div><dt>Tax {currentEstimate.taxIncluded ? "included" : "added"}</dt><dd>{money(currentEstimate.taxPaise)}</dd></div><div><dt>Estimated total</dt><dd>{money(currentEstimate.totalPaise)}</dd></div></dl><p>Prices and availability will be confirmed when ordering is available.</p></>}</section></div>
  </main>;
}
