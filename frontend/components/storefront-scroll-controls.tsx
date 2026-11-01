"use client";

import { ArrowUp, Check, ChevronLeft, Copy } from "lucide-react";
import { type FocusEvent, useEffect, useState } from "react";

const OFFER_CODE = "KORA20";

export default function StorefrontScrollControls() {
  const [showOffer, setShowOffer] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [offerExpanded, setOfferExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  useEffect(() => {
    const updateScrollState = () => {
      const scrollTop = window.scrollY;
      const pageBottom = document.documentElement.scrollHeight - window.innerHeight;
      setShowOffer(scrollTop > 150);
      setShowBackToTop(scrollTop > 80 && pageBottom - scrollTop < 260);
      setOfferExpanded(false);
    };

    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    return () => window.removeEventListener("scroll", updateScrollState);
  }, []);

  async function copyOfferCode() {
    try {
      await navigator.clipboard.writeText(OFFER_CODE);
      setCopied(true);
      setCopyError(false);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
  }

  function handleBlur(event: FocusEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOfferExpanded(false);
  }

  if (!showOffer && !showBackToTop) return null;

  return <div className="storefront-scroll-controls">
    {showOffer && <aside
      className={offerExpanded ? "floating-offer is-expanded" : "floating-offer"}
      aria-label="KORA first order offer"
      onMouseEnter={() => setOfferExpanded(true)}
      onMouseLeave={() => setOfferExpanded(false)}
      onFocusCapture={() => setOfferExpanded(true)}
      onBlurCapture={handleBlur}
    >
      <div className="floating-offer-panel" aria-hidden={!offerExpanded}>
        <p className="eyebrow">A welcome from KORA</p>
        <h2>20% off your first order</h2>
        <p className="floating-offer-description">A little something for finding your pair.</p>
        <div className="floating-offer-code-row"><span>Use code</span><code>{OFFER_CODE}</code></div>
        <button type="button" className="floating-offer-copy" onClick={copyOfferCode} tabIndex={offerExpanded ? 0 : -1}>
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? "Code copied" : "Copy code"}
        </button>
        <small role={copyError ? "status" : undefined}>{copyError ? "Copy wasn’t available. The code is KORA20." : "Save this code for when checkout opens."}</small>
      </div>
      <button
        className="floating-offer-tab"
        type="button"
        aria-expanded={offerExpanded}
        aria-label={offerExpanded ? "Close first order offer" : "Reveal first order offer"}
        onClick={() => setOfferExpanded((expanded) => !expanded)}
      >
        <ChevronLeft size={17} aria-hidden="true" />
        <span>20% OFF</span>
      </button>
    </aside>}

    {showBackToTop && <button
      type="button"
      className="back-to-top"
      aria-label="Back to top"
      title="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
    >
      <ArrowUp size={18} aria-hidden="true" />
    </button>}
  </div>;
}
