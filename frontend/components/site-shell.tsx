"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Heart, Menu, Search, ShoppingBag, UserRound, X } from "lucide-react";
import { type FocusEvent, type FormEvent, type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import AuthDialog from "@/components/auth-dialog";
import CookieConsent from "@/components/cookie-consent";
import { AuthProvider, useAuth } from "@/components/auth-context";
import KoraLogo from "@/components/kora-logo";
import StorefrontScrollControls from "@/components/storefront-scroll-controls";
import { StoreProvider, useStore } from "@/components/store-context";
import { requestNewsletterSignup } from "@/lib/api";
import { formatPrice } from "@/lib/catalog";
import { categorySlugFromSearch, storeProducts } from "@/lib/store-data";

const navigation = [
  { label: "Men", href: "/men" },
  { label: "Women", href: "/women" },
  { label: "Jeans", href: "/jeans" },
  { label: "Trousers", href: "/trousers" },
  { label: "Shorts", href: "/shorts" },
  { label: "Fit Guide", href: "/fit-engine" },
];

export default function SiteShell({ children }: { children: ReactNode }) {
  return <AuthProvider><StoreProvider><SiteFrame>{children}</SiteFrame></StoreProvider></AuthProvider>;
}

function SiteFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, authLoading, openAuthDialog } = useAuth();
  const { showToast } = useStore();

  useEffect(() => {
    const url = new URL(window.location.href);
    const authError = url.searchParams.get("auth_error");
    if (authError) {
      url.searchParams.delete("auth_error");
      window.history.replaceState(window.history.state, "", url);
      const messages: Record<string, string> = {
        google_not_configured: "Google sign-in hasn’t been enabled on the server yet.",
        google_cancelled: "Google sign-in was cancelled. You can try again or use email.",
        google_state: "That sign-in link expired or could not be verified. Please try again.",
        google_email_unverified: "Google couldn’t verify that email address. Try another account.",
        google_failed: "We couldn’t sign you in with Google. Please try again.",
        auth_not_configured: "Account sign-in is temporarily unavailable.",
      };
      openAuthDialog({ message: messages[authError] ?? "Sign-in didn’t finish. Please try again." });
      return;
    }

    const authResult = url.searchParams.get("auth");
    if (authResult === "login") {
      url.searchParams.delete("auth");
      window.history.replaceState(window.history.state, "", url);
      openAuthDialog();
      return;
    }
    if (authResult === "google") {
      if (authLoading) return;
      url.searchParams.delete("auth");
      window.history.replaceState(window.history.state, "", url);
      if (user) showToast("You’re signed in with Google.");
      else openAuthDialog({ message: "We couldn’t confirm your Google sign-in. Please try again." });
    }
  }, [pathname, authLoading, user, openAuthDialog, showToast]);

  return <>
    <SiteHeader />
    <AuthDialog />
    <StorefrontScrollControls />
    <CookieConsent />
    {children}
    {pathname !== "/login" && <SiteFooter />}
  </>;
}

function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { cartCount, favorites, setBagOpen } = useStore();
  const { user, openAuthDialog, authDialogOpen } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);
  const [isScrolled, setIsScrolled] = useState(false);
  const searchFormRef = useRef<HTMLFormElement>(null);
  const suggestionsId = "header-search-suggestions";
  const suggestions = useMemo(() => {
    const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (terms.length === 0) return [];

    return storeProducts.filter((product) => {
      const searchable = [product.name, product.category, product.department, product.label, product.color, product.description, product.slug, ...product.sizes].join(" ").toLowerCase();
      return terms.every((term) => searchable.includes(term));
    }).slice(0, 5);
  }, [search]);

  useEffect(() => {
    const updateScrollState = () => setIsScrolled(window.scrollY > 24);
    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    return () => window.removeEventListener("scroll", updateScrollState);
  }, []);

  function finishSearch() {
    const query = search.trim();
    if (!query) return;
    const category = categorySlugFromSearch(query);
    router.push(category ? `/${category}` : `/search?q=${encodeURIComponent(query)}`);
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setSuggestionsOpen(false);
    setActiveSuggestionIndex(-1);
  }

  function openProductSuggestion(slug: string) {
    router.push(`/product/${slug}`);
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setSuggestionsOpen(false);
    setActiveSuggestionIndex(-1);
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const activeSuggestion = suggestions[activeSuggestionIndex];
    if (suggestionsOpen && activeSuggestion) {
      openProductSuggestion(activeSuggestion.slug);
      return;
    }
    finishSearch();
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && suggestions.length > 0) {
      event.preventDefault();
      setSuggestionsOpen(true);
      setActiveSuggestionIndex((index) => index >= suggestions.length - 1 ? 0 : index + 1);
    } else if (event.key === "ArrowUp" && suggestions.length > 0) {
      event.preventDefault();
      setSuggestionsOpen(true);
      setActiveSuggestionIndex((index) => index <= 0 ? suggestions.length - 1 : index - 1);
    } else if (event.key === "Escape") {
      setSuggestionsOpen(false);
      setActiveSuggestionIndex(-1);
    }
  }

  function handleSearchBlur(event: FocusEvent<HTMLFormElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setSuggestionsOpen(false);
      setActiveSuggestionIndex(-1);
    }
  }

  useEffect(() => {
    if (!suggestionsOpen) return;
    const closeWhenClickingOutside = (event: PointerEvent) => {
      if (!searchFormRef.current?.contains(event.target as Node)) {
        setSuggestionsOpen(false);
        setActiveSuggestionIndex(-1);
      }
    };
    document.addEventListener("pointerdown", closeWhenClickingOutside);
    return () => document.removeEventListener("pointerdown", closeWhenClickingOutside);
  }, [suggestionsOpen]);

  return <header className={isScrolled ? "site-header is-scrolled" : "site-header"}>
    <div className="site-header-inner">
      <button type="button" className="mobile-menu-button" onClick={() => setMobileMenuOpen((open) => !open)} aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"} aria-expanded={mobileMenuOpen}>
        {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
      </button>
      <KoraLogo href="/" className="site-wordmark" />
      <nav className="site-nav" aria-label="Main navigation">
        {navigation.map((item) => <Link key={item.href} href={item.href} className={pathname === item.href ? "active" : ""} onClick={() => setMobileMenuOpen(false)}>{item.label}</Link>)}
      </nav>
      <div className="site-tools">
        <button type="button" className="mobile-search-trigger" aria-label="Open search" onClick={() => { setSearchOpen((open) => !open); setMobileMenuOpen(false); }}><Search size={17} /></button>
        <form ref={searchFormRef} className={searchOpen ? "header-search is-open" : "header-search"} role="search" onSubmit={submitSearch} onBlur={handleSearchBlur}>
          <Search size={15} aria-hidden="true" />
          <input
            aria-label="Search products"
            aria-autocomplete="list"
            aria-controls={suggestionsOpen && search.trim() ? suggestionsId : undefined}
            aria-expanded={suggestionsOpen && Boolean(search.trim())}
            aria-activedescendant={suggestionsOpen && activeSuggestionIndex >= 0 ? `header-search-option-${suggestions[activeSuggestionIndex]?.id}` : undefined}
            aria-haspopup="listbox"
            autoComplete="off"
            placeholder="Search…"
            role="combobox"
            value={search}
            onFocus={() => { if (search.trim()) setSuggestionsOpen(true); }}
            onChange={(event) => { setSearch(event.currentTarget.value); setSuggestionsOpen(true); setActiveSuggestionIndex(-1); }}
            onKeyDown={handleSearchKeyDown}
          />
          <button className="header-search-submit" type="submit" aria-label="Submit search"><ArrowRight size={13} /></button>
          {search && <button type="button" aria-label="Clear search" onClick={() => { setSearch(""); setActiveSuggestionIndex(-1); }}><X size={13} /></button>}
          {suggestionsOpen && search.trim() && <div className="header-search-suggestions">
            <p className="header-search-suggestions-heading">Suggestions</p>
            <ul id={suggestionsId} role="listbox" aria-label="Product suggestions">
              {suggestions.length > 0 ? suggestions.map((product, index) => <li key={product.id} role="presentation">
                <button
                  type="button"
                  id={`header-search-option-${product.id}`}
                  className={activeSuggestionIndex === index ? "header-search-suggestion active" : "header-search-suggestion"}
                  role="option"
                  aria-selected={activeSuggestionIndex === index}
                  onMouseEnter={() => setActiveSuggestionIndex(index)}
                  onFocus={() => setActiveSuggestionIndex(index)}
                  onClick={() => openProductSuggestion(product.slug)}
                >
                  <Image src={product.image} alt="" width={40} height={52} />
                  <span><strong>{product.name}</strong><small>{product.category} · {product.label}</small></span>
                  <b>{formatPrice(product.price)}</b>
                </button>
              </li>) : <li role="presentation"><button type="button" id="header-search-option-none" className="header-search-suggestion header-search-no-match" role="option" aria-selected={false} onClick={finishSearch}>Search for “{search.trim()}”</button></li>}
            </ul>
            {suggestions.length > 0 && <p className="header-search-suggestions-hint">Choose a pair or press Enter to search.</p>}
          </div>}
        </form>
        <button type="button" className="header-icon" onClick={() => { setMobileMenuOpen(false); openAuthDialog(); }} aria-label={user ? "Open your account" : "Sign in to your account"} aria-haspopup="dialog" aria-expanded={authDialogOpen}><UserRound size={17} /></button>
        {user && <>
          <Link href="/saved" className="header-icon" aria-label={`Saved items (${favorites.length})`}><Heart size={17} /><span className="header-count">{favorites.length}</span></Link>
          <button type="button" className="header-icon bag-trigger" onClick={() => setBagOpen(true)} aria-label={`Open bag with ${cartCount} items`}><ShoppingBag size={17} /><span className="bag-trigger-count">{cartCount}</span></button>
        </>}
      </div>
    </div>
    {mobileMenuOpen && <div className="mobile-menu">
      <nav aria-label="Mobile navigation">{navigation.map((item) => <Link key={item.href} href={item.href} className={pathname === item.href ? "active" : ""} onClick={() => setMobileMenuOpen(false)}>{item.label}<ArrowRight size={15} /></Link>)}</nav>
    </div>}
  </header>;
}

function SiteFooter() {
  const { user, openAuthDialog } = useAuth();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [subscribeError, setSubscribeError] = useState<string | null>(null);
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

  async function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (subscribing) return;
    setSubscribeError(null);
    setSubscribing(true);
    try {
      await requestNewsletterSignup(email);
      setSubscribed(true);
    } catch (error) {
      setSubscribeError(error instanceof Error ? error.message : "We couldn’t save your signup. Please try again.");
    } finally {
      setSubscribing(false);
    }
  }

  return <footer className="site-footer">
    <div className="footer-main">
      <div className="footer-newsletter">
        <KoraLogo href="/" className="site-wordmark" />
        <span className="footer-kicker">THE KORA LETTER</span>
        <h2>Occasional notes.</h2>
        <p>New fits, thoughtful releases, and useful notes from KORA.</p>
        {subscribed ? <p className="newsletter-success" role="status">Thanks. We’ve received your signup.</p> : <><form onSubmit={subscribe}><label className="sr-only" htmlFor="newsletter-email">Email address</label><input id="newsletter-email" type="email" required maxLength={254} placeholder="Your email address" value={email} onChange={(event) => setEmail(event.currentTarget.value)} /><button type="submit" disabled={subscribing}>{subscribing ? "Sending…" : "Subscribe"} <ArrowRight size={14} /></button></form>{subscribeError && <p className="form-error" role="alert">{subscribeError}</p>}</>}
      </div>
      <div className="footer-links"><span>Explore</span><Link href="/men">Men</Link><Link href="/women">Women</Link><Link href="/jeans">Jeans</Link><Link href="/trousers">Trousers</Link><Link href="/chinos">Chinos</Link><Link href="/shorts">Shorts</Link></div>
      <div className="footer-links"><span>Need a hand?</span><Link href="/fit-engine">Find your fit</Link>{supportEmail && <a href={`mailto:${supportEmail}`}>Contact us</a>}</div>
      <div className="footer-links footer-account-links"><span>Your KORA</span><button type="button" onClick={() => openAuthDialog()}>{user ? "Your account" : "Sign in"}</button><Link href="/saved">Saved items</Link></div>
    </div>
    <div className="footer-bottom"><span>© 2026 KORA</span><span>Denim, made personal.</span><button type="button" className="footer-cookie-settings" onClick={() => window.dispatchEvent(new Event("kora:open-cookie-settings"))}>Cookie settings</button></div>
  </footer>;
}
