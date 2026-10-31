"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Heart, Menu, Search, ShoppingBag, UserRound, X } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";

import AuthDialog from "@/components/auth-dialog";
import { AuthProvider, useAuth } from "@/components/auth-context";
import { StoreProvider, useStore } from "@/components/store-context";

const navigation = [
  { label: "Men", href: "/men" },
  { label: "Women", href: "/women" },
  { label: "Jeans", href: "/jeans" },
  { label: "Trousers", href: "/trousers" },
  { label: "Shorts", href: "/shorts" },
  { label: "Fit Engine", href: "/fit-engine" },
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

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = search.trim();
    router.push(query ? `/jeans?q=${encodeURIComponent(query)}` : "/jeans");
    setMobileMenuOpen(false);
    setSearchOpen(false);
  }

  return <header className="site-header">
    <div className="site-header-inner">
      <button type="button" className="mobile-menu-button" onClick={() => setMobileMenuOpen((open) => !open)} aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"} aria-expanded={mobileMenuOpen}>
        {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
      </button>
      <Link href="/" className="site-wordmark" aria-label="FORM/01 home">FORM/01</Link>
      <nav className="site-nav" aria-label="Main navigation">
        {navigation.map((item) => <Link key={item.href} href={item.href} className={pathname === item.href ? "active" : ""} onClick={() => setMobileMenuOpen(false)}>{item.label}</Link>)}
      </nav>
      <div className="site-tools">
        <button type="button" className="mobile-search-trigger" aria-label="Open search" onClick={() => { setSearchOpen((open) => !open); setMobileMenuOpen(false); }}><Search size={17} /></button>
        <form className={searchOpen ? "header-search is-open" : "header-search"} role="search" onSubmit={submitSearch}>
          <Search size={15} aria-hidden="true" />
          <input aria-label="Search products" placeholder="Search…" value={search} onChange={(event) => setSearch(event.currentTarget.value)} />
          <button className="header-search-submit" type="submit" aria-label="Submit search"><ArrowRight size={13} /></button>
          {search && <button type="button" aria-label="Clear search" onClick={() => setSearch("")}><X size={13} /></button>}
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
  const { user } = useAuth();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (email.trim()) setSubscribed(true);
  }

  return <footer className="site-footer">
    <div className="footer-benefits" aria-label="FORM/01 service benefits">
      <div><span className="footer-symbol">◉</span><p><strong>Clear fit choices</strong><small>Straight, relaxed and wide</small></p></div>
      <div><span className="footer-symbol">⬡</span><p><strong>Fit guidance</strong><small>A helpful place to begin</small></p></div>
      <div><span className="footer-symbol">↻</span><p><strong>Made to measure</strong><small>A more personal fit</small></p></div>
      <div><span className="footer-symbol">◇</span><p><strong>Fit, made easier</strong><small>More room for your day</small></p></div>
    </div>
    <div className="footer-main">
      <div className="footer-newsletter">
        <Link href="/" className="site-wordmark">FORM/01</Link>
        <h2>Occasional notes.</h2>
        <p>New fits, launches, and updates from FORM/01.</p>
        {subscribed ? <p className="newsletter-success" role="status">You’re on the list. See you in your inbox.</p> : <form onSubmit={subscribe}><label className="sr-only" htmlFor="newsletter-email">Email address</label><input id="newsletter-email" type="email" required placeholder="Your email address" value={email} onChange={(event) => setEmail(event.currentTarget.value)} /><button type="submit">Subscribe <ArrowRight size={14} /></button></form>}
      </div>
      <div className="footer-links"><span>Explore</span><Link href="/jeans">Jeans</Link><Link href="/trousers">Trousers</Link><Link href="/chinos">Chinos</Link><Link href="/shorts">Shorts</Link><Link href="/fit-engine">Fit Engine</Link></div>
      <div className="footer-links"><span>Need a hand?</span><a href="mailto:hello@form01.in">Contact us</a><Link href="/fit-engine">Find your fit</Link>{user && <Link href="/saved">Saved items</Link>}<a href="#returns">Shipping &amp; returns</a></div>
      <div className="footer-note"><p>A good fit,<br />made easier.</p><span>Started with a search of my own.</span></div>
    </div>
    <div className="footer-bottom"><span>© 2026 FORM/01</span><span>Denim, made personal.</span><div><a href="#privacy">Privacy</a><a href="#terms">Terms</a></div></div>
  </footer>;
}
