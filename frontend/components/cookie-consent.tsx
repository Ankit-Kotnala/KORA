"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const consentStorageKey = "kora-cookie-consent-v1";
const consentChangeEvent = "kora:cookie-consent-change";
const openSettingsEvent = "kora:open-cookie-settings";

function getConsentSnapshot() {
  try {
    return window.localStorage.getItem(consentStorageKey) ?? "unset";
  } catch {
    return "unset";
  }
}

function subscribeToConsent(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(consentChangeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(consentChangeEvent, onChange);
  };
}

export default function CookieConsent() {
  const savedConsent = useSyncExternalStore(subscribeToConsent, getConsentSnapshot, () => "loading");
  const [reopened, setReopened] = useState(false);
  const hasChoice = savedConsent === "all" || savedConsent === "essential";

  useEffect(() => {
    const openSettings = () => setReopened(true);
    window.addEventListener(openSettingsEvent, openSettings);
    return () => window.removeEventListener(openSettingsEvent, openSettings);
  }, []);

  function saveChoice(choice: "all" | "essential") {
    try {
      window.localStorage.setItem(consentStorageKey, choice);
    } catch {
      // Keep the choice for this visit even if browser storage is unavailable.
    }
    setReopened(false);
    window.dispatchEvent(new Event(consentChangeEvent));
  }

  if (savedConsent === "loading" || (hasChoice && !reopened)) return null;

  return <aside className="cookie-consent" role="region" aria-labelledby="cookie-consent-title" aria-describedby="cookie-consent-description">
    <div className="cookie-consent-inner">
      <div className="cookie-consent-copy">
        <h2 id="cookie-consent-title">Cookie preferences</h2>
        <p id="cookie-consent-description">Essential cookies keep sign-in secure. Choose whether to allow optional cookies. You can change your choice in Cookie settings.</p>
      </div>
      <div className="cookie-consent-actions" aria-label="Cookie choices">
        <button type="button" className="cookie-consent-reject" onClick={() => saveChoice("essential")}>Reject optional</button>
        <button type="button" className="cookie-consent-accept" onClick={() => saveChoice("all")}>Accept all</button>
      </div>
    </div>
  </aside>;
}
