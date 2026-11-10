"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/components/auth-context";
import { addAccountCartLine, adjustAccountCartLine, getAccountStore, setAccountSavedItem, type AccountCartLine, type AccountStore } from "@/lib/api";
import { formatPrice } from "@/lib/catalog";
import { storeProducts, type StoreProduct } from "@/lib/store-data";

type CartLine = { product: StoreProduct; size: string; quantity: number };
type PersistentStore = { cart: CartLine[]; favorites: string[] };
type StoreContextValue = {
  cart: CartLine[];
  cartCount: number;
  cartSubtotal: number;
  favorites: string[];
  storeLoading: boolean;
  storeError: string | null;
  retryStore: () => void;
  addToBag: (product: StoreProduct, size?: string) => Promise<boolean>;
  changeQuantity: (productId: string, size: string, delta: number) => Promise<void>;
  isFavorite: (productId: string) => boolean;
  toggleFavorite: (productId: string) => Promise<void>;
  bagOpen: boolean;
  setBagOpen: (open: boolean) => void;
  toast: string | null;
  showToast: (message: string) => void;
};

const StoreContext = createContext<StoreContextValue | null>(null);
const EMPTY_STORE: PersistentStore = { cart: [], favorites: [] };

function productForAccountLine(line: AccountCartLine): StoreProduct | null {
  const product = storeProducts.find((item) => item.id === line.productId);
  if (product) return product;
  if (!line.custom || !line.productId.startsWith("custom-")) return null;

  const baseProduct = storeProducts.find((item) => item.category === "Jeans" && item.fit === line.custom?.fit);
  if (!baseProduct) return null;
  return {
    ...baseProduct,
    id: line.productId,
    slug: "made-to-measure-pair",
    index: "CUSTOM",
    name: `${line.custom.fit[0].toUpperCase()}${line.custom.fit.slice(1)} made to measure`,
    label: "Made to measure",
    price: line.custom.price,
    description: "Your selected silhouette, adjusted around the measurements you shared.",
  };
}

function hydrateAccountStore(accountStore: AccountStore): PersistentStore {
  return {
    cart: accountStore.cart.flatMap((line) => {
      const product = productForAccountLine(line);
      return product ? [{ product, size: line.size, quantity: line.quantity }] : [];
    }),
    favorites: accountStore.favorites.filter((id) => storeProducts.some((product) => product.id === id)),
  };
}

function accountLineForProduct(product: StoreProduct, size: string): Omit<AccountCartLine, "quantity"> {
  const customId = product.id.startsWith("custom-");
  return {
    productId: product.id,
    size,
    ...(customId ? { custom: { fit: product.fit, price: product.price } } : {}),
  };
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider.");
  return store;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, authLoading } = useAuth();
  const [persistent, setPersistent] = useState<PersistentStore>(EMPTY_STORE);
  const [storeOwner, setStoreOwner] = useState<string | null>(null);
  const [storeLoading, setStoreLoading] = useState(true);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const currentUserId = useRef<string | null>(null);
  const loadedUserId = useRef<string | null>(null);
  const loadRequest = useRef<{ userId: string; promise: Promise<AccountStore> } | null>(null);
  const loadGeneration = useRef(0);
  const favoriteMutations = useRef(new Set<string>());

  const loadAccountStore = useCallback(async (userId: string) => {
    if (!authLoading && user?.id === userId) currentUserId.current = userId;
    if (loadedUserId.current === userId) return true;
    const generation = loadGeneration.current;

    let request = loadRequest.current;
    if (!request || request.userId !== userId) {
      request = { userId, promise: getAccountStore() };
      loadRequest.current = request;
    }
    setStoreLoading(true);
    setStoreError(null);

    try {
      const accountStore = await request.promise;
      if (currentUserId.current !== userId || loadGeneration.current !== generation) return false;
      if (loadedUserId.current !== userId) {
        setPersistent(hydrateAccountStore(accountStore));
        loadedUserId.current = userId;
        setStoreOwner(userId);
      }
      return true;
    } catch {
      if (loadRequest.current === request) loadRequest.current = null;
      if (currentUserId.current === userId && loadGeneration.current === generation) setStoreError("Your bag and saved items couldn’t be loaded. Please try again.");
      return false;
    } finally {
      if (loadRequest.current === request) loadRequest.current = null;
      if (currentUserId.current === userId && loadGeneration.current === generation) setStoreLoading(false);
    }
  }, [authLoading, user?.id]);

  // Clear the previous customer's account data as soon as the session changes.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (authLoading) return;
    const userId = user?.id ?? null;
    loadGeneration.current += 1;
    loadRequest.current = null;
    currentUserId.current = userId;
    loadedUserId.current = null;
    setStoreOwner(null);
    setPersistent(EMPTY_STORE);
    setStoreError(null);
    if (!userId) {
      setStoreLoading(false);
      return;
    }
    void loadAccountStore(userId);
  }, [user?.id, authLoading, loadAccountStore]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const accountStore = user && storeOwner === user.id ? persistent : EMPTY_STORE;
  const { cart, favorites } = accountStore;
  const cartCount = useMemo(() => cart.reduce((total, line) => total + line.quantity, 0), [cart]);
  const cartSubtotal = useMemo(() => cart.reduce((total, line) => total + line.product.price * line.quantity, 0), [cart]);

  async function addToBag(product: StoreProduct, size = "32") {
    if (!user) {
      setToast("Sign in to keep this pair in your bag.");
      return false;
    }
    if (!(await loadAccountStore(user.id))) return false;

    try {
      const result = await addAccountCartLine(accountLineForProduct(product, size));
      if (currentUserId.current !== user.id) return false;
      const updatedProduct = productForAccountLine(result.line);
      if (!updatedProduct) throw new Error("This product is no longer available.");
      setPersistent((current) => ({
        ...current,
        cart: [
          ...current.cart.filter((line) => line.product.id !== result.line.productId || line.size !== result.line.size),
          { product: updatedProduct, size: result.line.size, quantity: result.line.quantity },
        ],
      }));
      setToast(`${product.name} added to your bag.`);
      return true;
    } catch (error) {
      setToast(error instanceof Error ? error.message : "We couldn’t update your bag. Please try again.");
      return false;
    }
  }

  async function changeQuantity(productId: string, size: string, delta: number) {
    if (!user || (delta !== -1 && delta !== 1) || !(await loadAccountStore(user.id))) return;
    try {
      const line = cart.find((item) => item.product.id === productId && item.size === size);
      const productLine = line ? accountLineForProduct(line.product, size) : { productId, size };
      const result = await adjustAccountCartLine({ ...productLine, delta });
      if (currentUserId.current !== user.id) return;
      setPersistent((current) => ({
        ...current,
        cart: result.line
          ? current.cart.map((line) => line.product.id === productId && line.size === size ? { ...line, quantity: result.line!.quantity } : line)
          : current.cart.filter((line) => line.product.id !== productId || line.size !== size),
      }));
    } catch (error) {
      setToast(error instanceof Error ? error.message : "We couldn’t update your bag. Please try again.");
    }
  }

  async function toggleFavorite(productId: string) {
    if (!user || favoriteMutations.current.has(productId)) return;
    const userId = user.id;
    favoriteMutations.current.add(productId);
    let wasSaved: boolean | null = null;
    try {
      if (!(await loadAccountStore(userId)) || currentUserId.current !== userId) return;
      wasSaved = favorites.includes(productId);
      const saved = !wasSaved;
      setPersistent((current) => ({
        ...current,
        favorites: saved
          ? current.favorites.includes(productId) ? current.favorites : [...current.favorites, productId]
          : current.favorites.filter((id) => id !== productId),
      }));
      await setAccountSavedItem(productId, saved);
      if (currentUserId.current === userId) setToast(saved ? "Saved for later." : "Removed from saved items.");
    } catch (error) {
      if (currentUserId.current === userId && wasSaved !== null) {
        setPersistent((current) => ({
          ...current,
          favorites: wasSaved
            ? current.favorites.includes(productId) ? current.favorites : [...current.favorites, productId]
            : current.favorites.filter((id) => id !== productId),
        }));
      }
      setToast(error instanceof Error ? error.message : "We couldn’t update your saved items. Please try again.");
    } finally {
      favoriteMutations.current.delete(productId);
    }
  }

  const value: StoreContextValue = {
    cart,
    cartCount,
    cartSubtotal,
    favorites,
    storeLoading: authLoading || (Boolean(user) && storeOwner !== user?.id && !storeError) || storeLoading,
    storeError,
    retryStore: () => {
      if (!user) return;
      loadedUserId.current = null;
      void loadAccountStore(user.id);
    },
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
    cart, cartCount, cartSubtotal, changeQuantity, bagOpen, setBagOpen, storeError, storeLoading, retryStore,
    toast,
  } = useStore();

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
          <header className="bag-panel-head"><div><span className="eyebrow">KORA</span><h2 id="bag-title">Your bag <small>({cartCount})</small></h2></div><button type="button" className="icon-button" onClick={() => setBagOpen(false)} aria-label="Close bag"><X size={19} /></button></header>
          <div className="bag-panel-lines">
            {storeLoading ? <div className="bag-empty" role="status"><p>Loading your bag…</p></div> : storeError ? <div className="bag-empty"><p role="alert">{storeError}</p><button type="button" className="text-link" onClick={retryStore}>Try again</button></div> : cart.length === 0 ? <div className="bag-empty"><ShoppingBag size={28} strokeWidth={1.3} /><p>Your bag is empty.</p><span>Find a fit that feels like yours.</span></div> : cart.map((line) => <article className="bag-line" key={`${line.product.id}-${line.size}`}>
              <LinkImage product={line.product} />
              <div className="bag-line-copy"><div><strong>{line.product.name}</strong><span>{line.product.color} · Size {line.size}</span></div><b>{formatPrice(line.product.price * line.quantity)}</b><div className="bag-quantity"><button type="button" onClick={() => changeQuantity(line.product.id, line.size, -1)} aria-label="Remove one"><Minus size={13} /></button><span>{line.quantity}</span><button type="button" onClick={() => changeQuantity(line.product.id, line.size, 1)} aria-label={line.quantity >= 100 ? "Maximum quantity reached" : "Add one"} disabled={line.quantity >= 100}><Plus size={13} /></button></div></div>
            </article>)}
          </div>
          {cart.length > 0 && <footer className="bag-panel-foot"><div><span>Subtotal</span><strong>{formatPrice(cartSubtotal)}</strong></div><small>Shipping and taxes are reviewed next.</small><Link href="/checkout" className="button-dark full-width" onClick={() => setBagOpen(false)}>Review your bag <ArrowRight size={16} /></Link></footer>}
        </motion.aside>
      </motion.div>}
    </AnimatePresence>

    <AnimatePresence>{toast && <motion.div className="store-toast" role="status" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}><Check size={15} />{toast}</motion.div>}</AnimatePresence>
  </>;
}

function LinkImage({ product }: { product: StoreProduct }) {
  return <div className="bag-product-image"><Image src={product.image} alt={product.alt} fill sizes="92px" /></div>;
}
