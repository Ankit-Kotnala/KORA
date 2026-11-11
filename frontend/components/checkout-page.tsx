"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, type FormEvent } from "react";
import { ArrowRight, Check, LockKeyhole } from "lucide-react";

import { useAuth } from "@/components/auth-context";
import { useStore } from "@/components/store-context";
import { createCheckoutOrder, getCheckoutEstimate, markCheckoutPaymentFailed, saveCheckoutAddress, verifyCheckoutPayment, type CheckoutAddress, type CheckoutEstimate } from "@/lib/api";

const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);
const RAZORPAY_SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

type RazorpaySuccess = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayFailure = { error?: { description?: string } };
type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
  handler: (result: RazorpaySuccess) => void | Promise<void>;
  modal: { ondismiss: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => {
      open: () => void;
      on: (event: "payment.failed", callback: (failure: RazorpayFailure) => void) => void;
    };
  }
}

const initialAddress = (name = "", phone = ""): CheckoutAddress => ({
  label: "Home", recipient: name, phone, line1: "", line2: "", city: "", state: "", pincode: "", landmark: "",
});

export default function CheckoutPage() {
  const { user, authLoading, openAuthDialog } = useAuth();
  const { cart, storeLoading, storeError, retryStore } = useStore();
  const [address, setAddress] = useState<CheckoutAddress>(() => initialAddress(user?.name, user?.phone));
  const [estimate, setEstimate] = useState<{ value: CheckoutEstimate; pincode: string; bag: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<{ orderNumber: string; message?: string } | null>(null);
  const bag = JSON.stringify(cart.map((line) => [line.product.id, line.size, line.quantity]));
  const currentEstimate = estimate && estimate.pincode === address.pincode && estimate.bag === bag ? estimate.value : null;

  function updateAddress<K extends keyof CheckoutAddress>(key: K, value: CheckoutAddress[K]) {
    setAddress((current) => ({ ...current, [key]: value }));
    setEstimate(null);
    setNotice(null);
    setPaymentError(null);
  }

  async function loadRazorpay() {
    if (window.Razorpay) return true;
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${RAZORPAY_SCRIPT}"]`);
    if (existing) {
      await new Promise<void>((resolve, reject) => {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("Razorpay checkout couldn’t load. Check your connection and try again.")), { once: true });
        if (window.Razorpay) resolve();
      });
      return Boolean(window.Razorpay);
    }
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = RAZORPAY_SCRIPT;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Razorpay checkout couldn’t load. Check your connection and try again."));
      document.body.appendChild(script);
    });
    return Boolean(window.Razorpay);
  }

  async function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setError(null); setEstimate(null); setNotice(null);
    try {
      let addressSaved = true;
      try { await saveCheckoutAddress(address); } catch { addressSaved = false; }
      const value = await getCheckoutEstimate(address.pincode, appliedCoupon || undefined);
      setEstimate({ value, pincode: address.pincode, bag });
      setNotice(addressSaved ? "Delivery and order total confirmed. This address is saved to your KORA account." : "Delivery and order total confirmed, but the address could not be saved. You can add it from Account → Addresses.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn’t prepare your estimate.");
    } finally { setLoading(false); }
  }

  async function applyCoupon(code: string) {
    const normalizedCode = code.trim().toUpperCase();
    setCouponBusy(true); setCouponError(null); setError(null); setNotice(null);
    try {
      const value = await getCheckoutEstimate(address.pincode, normalizedCode || undefined);
      setAppliedCoupon(normalizedCode);
      setCouponInput(normalizedCode);
      setEstimate({ value, pincode: address.pincode, bag });
      setNotice(normalizedCode ? `${normalizedCode} applied to your order.` : "Coupon removed.");
    } catch (caught) {
      setCouponError(caught instanceof Error ? caught.message : "We couldn’t check that coupon.");
    } finally { setCouponBusy(false); }
  }

  async function placeOrder() {
    setPaymentBusy(true); setPaymentError(null); setNotice(null);
    try {
      if (!currentEstimate) throw new Error("Check your delivery PIN code and estimate before paying.");
      if (currentEstimate.paymentMode === "unavailable") throw new Error("Payments aren’t configured on this environment yet.");
      if (currentEstimate.paymentMode === "razorpay_test" && (!await loadRazorpay() || !window.Razorpay)) throw new Error("Razorpay checkout couldn’t load. Check your connection and try again.");
      const checkoutAddress = { ...address, recipient: address.recipient || user?.name || "", phone: address.phone || user?.phone || "" };
      const created = await createCheckoutOrder(checkoutAddress, appliedCoupon || undefined);
      if (created.amountPaise !== currentEstimate.totalPaise) {
        setEstimate(null);
        throw new Error("Your bag total has changed. Check delivery and the updated total before paying.");
      }
      const Razorpay = window.Razorpay;
      if (!Razorpay) throw new Error("Razorpay checkout couldn’t load. Check your connection and try again.");
      const checkout = new Razorpay({
        key: created.keyId,
        amount: created.amountPaise,
        currency: created.currency,
        name: "KORA",
        description: `Order ${created.orderNumber}`,
        order_id: created.razorpayOrderId,
        prefill: created.customer,
        theme: { color: "#344f9a" },
        handler: async (payment) => {
          setPaymentBusy(true);
          try {
            const result = await verifyCheckoutPayment({ orderId: created.orderId, razorpayPaymentId: payment.razorpay_payment_id, razorpaySignature: payment.razorpay_signature });
            setCompletedOrder({ orderNumber: result.order.orderNumber, message: result.message });
            setEstimate(null);
            retryStore();
          } catch (caught) {
            setPaymentError(caught instanceof Error ? caught.message : "Payment was received, but we couldn’t confirm it yet. Check your orders shortly.");
          } finally { setPaymentBusy(false); }
        },
        modal: { ondismiss: () => setPaymentBusy(false) },
      });
      checkout.on("payment.failed", (failure) => {
        void markCheckoutPaymentFailed(created.orderId).catch(() => undefined);
        setPaymentError(failure.error?.description || "Payment didn’t go through. Your bag is still saved; please try again.");
        setPaymentBusy(false);
      });
      checkout.open();
    } catch (caught) {
      setPaymentError(caught instanceof Error ? caught.message : "We couldn’t start checkout. Please try again.");
      setPaymentBusy(false);
    }
  }

  if (authLoading || (user && storeLoading)) return <main className="checkout-page section-shell"><p role="status">Loading your bag…</p></main>;
  if (!user) return <main className="checkout-page section-shell"><h1>Review your bag.</h1><p>Sign in to see your saved bag.</p><button className="button-dark" type="button" onClick={() => openAuthDialog()}>Sign in <ArrowRight size={15} /></button></main>;
  if (storeError) return <main className="checkout-page section-shell"><h1>Review your bag.</h1><p role="alert">{storeError}</p><button className="button-dark" type="button" onClick={retryStore}>Try again</button></main>;
  if (!cart.length && !completedOrder) return <main className="checkout-page section-shell"><h1>Your bag is empty.</h1><Link href="/jeans" className="button-dark">Explore jeans <ArrowRight size={15} /></Link></main>;

  if (completedOrder) return <main className="checkout-page section-shell checkout-complete"><span className="checkout-success-mark"><Check size={24} /></span><p className="eyebrow">ORDER RECEIVED</p><h1>Thank you.</h1><p>{completedOrder.message || `Your order ${completedOrder.orderNumber} is confirmed.`}</p><div className="checkout-success-actions"><Link href="/account" className="button-dark">View your account <ArrowRight size={15} /></Link><Link href="/jeans" className="text-link">Continue exploring</Link></div></main>;

  return <main className="checkout-page section-shell">
    <p className="eyebrow">YOUR BAG / DELIVERY</p><h1>Review your bag.</h1>
    <p>Enter your delivery details to confirm availability and see your order total.</p>
    <div className="checkout-layout">
      <section className="checkout-card"><h2>Delivery</h2>
        <form onSubmit={calculate} className="checkout-form checkout-address-form">
          <label><span>Recipient name</span><input required minLength={2} maxLength={80} autoComplete="name" value={address.recipient || user.name} onChange={(event) => updateAddress("recipient", event.currentTarget.value)} /></label>
          <label><span>Mobile number</span><input required type="tel" pattern="(?:\+?91[\s-]?)?[6-9][0-9]{9}" maxLength={20} autoComplete="tel" placeholder="10-digit mobile number" value={address.phone || user.phone || ""} onChange={(event) => updateAddress("phone", event.currentTarget.value)} /></label>
          <label><span>Address</span><input required minLength={3} maxLength={120} autoComplete="address-line1" placeholder="House / flat, street, area" value={address.line1} onChange={(event) => updateAddress("line1", event.currentTarget.value)} /></label>
          <label><span>Apartment, suite, etc. <small>Optional</small></span><input maxLength={120} autoComplete="address-line2" value={address.line2} onChange={(event) => updateAddress("line2", event.currentTarget.value)} /></label>
          <div className="checkout-address-row"><label><span>City</span><input required minLength={2} maxLength={60} autoComplete="address-level2" value={address.city} onChange={(event) => updateAddress("city", event.currentTarget.value)} /></label><label><span>State</span><input required minLength={2} maxLength={60} autoComplete="address-level1" value={address.state} onChange={(event) => updateAddress("state", event.currentTarget.value)} /></label></div>
          <div className="checkout-address-row"><label><span>Indian PIN code</span><input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" value={address.pincode} onChange={(event) => updateAddress("pincode", event.currentTarget.value.replace(/\D/g, "").slice(0, 6))} /></label><label><span>Landmark <small>Optional</small></span><input maxLength={80} value={address.landmark} onChange={(event) => updateAddress("landmark", event.currentTarget.value)} /></label></div>
          <button className="button-dark" disabled={loading}>{loading ? "Checking delivery…" : "Check delivery & total"}<ArrowRight size={15} /></button>
        </form>
        {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="checkout-notice checkout-notice-success" role="status">{notice}</p>}
      </section>
      <section className="checkout-card"><h2>Your order</h2>
        <div className="checkout-lines">{cart.map((line) => <div className="checkout-product-line" key={`${line.product.id}-${line.size}`}><div className="checkout-product-image"><Image src={line.product.image} alt={line.product.alt} fill sizes="88px" /></div><div className="checkout-product-copy"><span>{line.product.name}<small>Size {line.size} · Qty {line.quantity}</small></span><strong>{money(Math.round(line.product.price * 100) * line.quantity)}</strong></div></div>)}</div>
        <div className="checkout-coupon"><label htmlFor="checkout-coupon">Coupon code</label><div><input id="checkout-coupon" autoComplete="off" maxLength={40} placeholder="Enter a code" value={couponInput} onChange={(event) => { setCouponInput(event.currentTarget.value.toUpperCase()); setCouponError(null); }} /><button type="button" className="button-light" disabled={couponBusy || !/^\d{6}$/.test(address.pincode) || !couponInput.trim()} onClick={() => void applyCoupon(couponInput)}>{couponBusy ? "Checking…" : "Apply"}</button>{currentEstimate?.couponCode && <button type="button" className="text-link" disabled={couponBusy} onClick={() => void applyCoupon("")}>Remove</button>}</div>{couponError && <p className="form-error" role="alert">{couponError}</p>}{!/^\d{6}$/.test(address.pincode) && <small>Enter your delivery PIN code before applying a coupon.</small>}</div>
        {!currentEstimate ? <p className="checkout-summary-prompt">Check your PIN code to confirm delivery and see shipping and tax.</p> : <>
          {currentEstimate.previewOnly && <p className="checkout-preview-note" role="note">Local preview only: this estimate may use demo catalog pricing and does not confirm live stock, delivery coverage, shipping or tax. Complete store setup before accepting real orders.</p>}
          <dl className="checkout-totals"><div><dt>Items</dt><dd>{money(currentEstimate.subtotalPaise)}</dd></div>{currentEstimate.couponCode && <div className="checkout-discount-line"><dt>Coupon {currentEstimate.couponCode} ({currentEstimate.couponPercentOff}% off)</dt><dd>−{money(currentEstimate.discountPaise)}</dd></div>}<div><dt>Shipping</dt><dd>{money(currentEstimate.shippingPaise)}</dd></div><div><dt>Tax {currentEstimate.taxIncluded ? "included" : "added"}</dt><dd>{money(currentEstimate.taxPaise)}</dd></div><div><dt>Total</dt><dd>{money(currentEstimate.totalPaise)}</dd></div></dl>
          <button type="button" className="button-dark full-width checkout-pay-button" disabled={paymentBusy || currentEstimate.paymentMode === "unavailable"} onClick={() => void placeOrder()}>{paymentBusy ? "Opening secure checkout…" : currentEstimate.paymentMode === "unavailable" ? "Payments unavailable" : `Pay ${money(currentEstimate.totalPaise)}`}<ArrowRight size={16} /></button>
          {paymentError && <p className="form-error checkout-payment-error" role="alert">{paymentError}</p>}
          <p className="checkout-secure-note">{currentEstimate.paymentMode === "razorpay_test" ? <><LockKeyhole size={14} /> Razorpay test checkout · no real charge</> : "Configure Razorpay test credentials to enable checkout"}</p>
          {currentEstimate.paymentMode === "unavailable" ? <p className="checkout-test-note">No order will be placed until payment is confirmed. Add Razorpay test credentials to enable sandbox checkout.</p> : <p className="checkout-test-note">Your bag stays saved until Razorpay confirms payment. Test payments are simulated and do not create a real purchase.</p>}
        </>}
      </section>
    </div>
  </main>;
}
