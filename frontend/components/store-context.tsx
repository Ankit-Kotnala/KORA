"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { formatPrice } from "@/lib/catalog";
import type { StoreProduct } from "@/lib/store-data";

type CartLine = { product: StoreProduct; size: string; quantity: number };
type PersistentStore = { cart: CartLine[]; favorites: string[] };
type StoreContextValue = {
  cart: CartLine[];
  cartCount: number;
  cartSubtotal: number;
  favorites: string[];
  addToBag: (product: StoreProduct, size?: string) => void;
  changeQuantity: (productId: string, size: string, delta: number) => void;
  isFavorite: (productId: string) => boolean;
  toggleFavorite: (productId: string) => void;
  bagOpen: boolean;
  setBagOpen: (open: boolean) => void;
  toast: string | null;
  showToast: (message: string) => void;
};

const StoreContext = createContext<StoreContextValue | null>(null);
const CART_STORAGE_KEY = "form01-cart-v1";
const FAVORITES_STORAGE_KEY = "form01-saved-v1";
const EMPTY_STORE: PersistentStore = { cart: [], favorites: [] };
let persistentStore = EMPTY_STORE;
let persistentStoreReady = false;
const storeListeners = new Set<() => void>();

function readPersistentStore() {
  if (persistentStoreReady || typeof window === "undefined") return;
  persistentStoreReady = true;
  try {
    const savedCart = window.localStorage.getItem(CART_STORAGE_KEY);
    const savedFavorites = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    persistentStore = {
      cart: savedCart ? JSON.parse(savedCart) as CartLine[] : [],
      favorites: savedFavorites ? JSON.parse(savedFavorites) as string[] : [],
    };
  } catch {
    persistentStore = EMPTY_STORE;
    try {
      window.localStorage.removeItem(CART_STORAGE_KEY);
      window.localStorage.removeItem(FAVORITES_STORAGE_KEY);
    } catch { /* Storage can be disabled by the browser. */ }
  }
}

function subscribeToStore(listener: () => void) {
  storeListeners.add(listener);
  readPersistentStore();
  return () => storeListeners.delete(listener);
}

function getStoreSnapshot() {
  readPersistentStore();
  return persistentStore;
}

function updatePersistentStore(update: (current: PersistentStore) => PersistentStore) {
  readPersistentStore();
  persistentStore = update(persistentStore);
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(persistentStore.cart));
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(persistentStore.favorites));
  } catch { /* Keep the in-memory bag usable when storage is unavailable. */ }
  storeListeners.forEach((listener) => listener());
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider.");
  return store;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const persistent = useSyncExternalStore(subscribeToStore, getStoreSnapshot, () => EMPTY_STORE);
  const { cart, favorites } = persistent;
  const [bagOpen, setBagOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const cartCount = useMemo(() => cart.reduce((total, line) => total + line.quantity, 0), [cart]);
  const cartSubtotal = useMemo(() => cart.reduce((total, line) => total + line.product.price * line.quantity, 0), [cart]);

  function addToBag(product: StoreProduct, size = "32") {
    updatePersistentStore((store) => {
      const current = store.cart;
      const existing = current.find((line) => line.product.id === product.id && line.size === size);
      const cart = existing
        ? current.map((line) => line.product.id === product.id && line.size === size ? { ...line, quantity: line.quantity + 1 } : line)
        : [...current, { product, size, quantity: 1 }];
      return { ...store, cart };
    });
    setToast(`${product.name} added to your bag.`);
  }

  function changeQuantity(productId: string, size: string, delta: number) {
    updatePersistentStore((store) => ({
      ...store,
      cart: store.cart
        .map((line) => line.product.id === productId && line.size === size ? { ...line, quantity: line.quantity + delta } : line)
        .filter((line) => line.quantity > 0),
    }));
  }

  function toggleFavorite(productId: string) {
    updatePersistentStore((store) => ({
      ...store,
      favorites: store.favorites.includes(productId) ? store.favorites.filter((id) => id !== productId) : [...store.favorites, productId],
    }));
  }

  const value: StoreContextValue = {
    cart,
    cartCount,
    cartSubtotal,
    favorites,
    addToBag,
    changeQuantity,
    isFavorite: (productId) => favorites.includes(productId),
    toggleFavorite,
    bagOpen,
    setBagOpen,
    toast,
    showToast: setToast,
  };

  return <StoreContext.Provider value={value}>{children}<StoreOverlays /></StoreContext.Provider>;
}

function StoreOverlays() {
  const {
    cart, cartCount, cartSubtotal, changeQuantity, bagOpen, setBagOpen,
    toast,
  } = useStore();
  const [checkoutMessage, setCheckoutMessage] = useState(false);

  useEffect(() => {
    document.body.classList.toggle("is-locked", bagOpen);
    return () => document.body.classList.remove("is-locked");
  }, [bagOpen]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setBagOpen(false);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [setBagOpen]);

  return <>
    <AnimatePresence>
      {bagOpen && <motion.div className="store-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <button type="button" className="store-backdrop" onClick={() => setBagOpen(false)} aria-label="Close bag" />
        <motion.aside className="bag-panel" role="dialog" aria-modal="true" aria-labelledby="bag-title" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ duration: 0.26 }}>
          <header className="bag-panel-head"><div><span className="eyebrow">FORM/01</span><h2 id="bag-title">Your bag <small>({cartCount})</small></h2></div><button type="button" className="icon-button" onClick={() => setBagOpen(false)} aria-label="Close bag"><X size={19} /></button></header>
          <div className="bag-panel-lines">
            {cart.length === 0 ? <div className="bag-empty"><ShoppingBag size={28} strokeWidth={1.3} /><p>Your bag is empty.</p><span>Find a fit that feels like yours.</span></div> : cart.map((line) => <article className="bag-line" key={`${line.product.id}-${line.size}`}>
              <LinkImage product={line.product} />
              <div className="bag-line-copy"><div><strong>{line.product.name}</strong><span>{line.product.color} · Size {line.size}</span></div><b>{formatPrice(line.product.price * line.quantity)}</b><div className="bag-quantity"><button type="button" onClick={() => changeQuantity(line.product.id, line.size, -1)} aria-label="Remove one"><Minus size={13} /></button><span>{line.quantity}</span><button type="button" onClick={() => changeQuantity(line.product.id, line.size, 1)} aria-label="Add one"><Plus size={13} /></button></div></div>
            </article>)}
          </div>
          {cart.length > 0 && <footer className="bag-panel-foot"><div><span>Subtotal</span><strong>{formatPrice(cartSubtotal)}</strong></div><small>Shipping is calculated at checkout.</small><button type="button" className="button-dark full-width" onClick={() => setCheckoutMessage(true)}>Continue to checkout <ArrowRight size={16} /></button>{checkoutMessage && <p className="checkout-note" role="status">Checkout will be available when payments are connected.</p>}</footer>}
        </motion.aside>
      </motion.div>}
    </AnimatePresence>

    <AnimatePresence>{toast && <motion.div className="store-toast" role="status" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}><Check size={15} />{toast}</motion.div>}</AnimatePresence>
  </>;
}

function LinkImage({ product }: { product: StoreProduct }) {
  return <div className="bag-product-image"><Image src={product.image} alt={product.alt} fill sizes="92px" /></div>;
}
