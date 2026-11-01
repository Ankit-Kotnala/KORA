"use client";

import { Check, Copy, X } from "lucide-react";
import { useState } from "react";

const OFFER_CODE = "KORA20";

export default function FirstOrderOffer() {
  const [visible, setVisible] = useState(true);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  async function copyOfferCode() {
    try {
      await navigator.clipboard.writeText(OFFER_CODE);
      setCopied(true);
      setCopyError(false);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
  }

  if (!visible) return null;

  return <aside className="first-order-offer" aria-label="First order offer">
    <div className="first-order-offer-copy">
      <span className="first-order-offer-label">A welcome from KORA</span>
      <p><strong>20% off your first order</strong><span className="offer-divider">·</span><span className="offer-use-code">Use code</span><code>{OFFER_CODE}</code></p>
      <small>Coming soon when checkout opens.</small>
    </div>
    <div className="first-order-offer-actions">
      <button type="button" className="offer-copy-button" onClick={copyOfferCode} aria-live="polite" aria-label={copied ? "Code copied" : "Copy KORA20"}>
        {copied ? <Check size={14} /> : <Copy size={14} />}
        <span>{copied ? "Code copied" : "Copy code"}</span>
      </button>
      <button type="button" className="offer-close-button" onClick={() => setVisible(false)} aria-label="Dismiss first order offer"><X size={15} /></button>
    </div>
    {copyError && <span className="offer-copy-feedback" role="status">Copy wasn’t available. Select KORA20 to copy it.</span>}
  </aside>;
}
