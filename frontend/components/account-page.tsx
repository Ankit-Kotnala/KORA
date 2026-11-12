"use client";

import Image from "next/image";
import { ArrowRight, Briefcase, Check, Home, MapPin, Package, Pencil, Phone, Plus, UserRound, X } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";

import { useAuth } from "@/components/auth-context";
import { useStore } from "@/components/store-context";
import { cancelAccountOrder, getAccountOrders, getAccountProfile, logOut, updateAccountProfile, type CheckoutOrder, type DeliveryAddress } from "@/lib/api";
import { downloadOrderReceipt } from "@/lib/order-receipt";
import { storeProducts } from "@/lib/store-data";

type AddressDraft = Omit<DeliveryAddress, "id">;
type AccountView = "overview" | "details" | "addresses" | "orders";

const emptyAddress: AddressDraft = {
  recipient: "",
  label: "Home",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  pincode: "",
  landmark: "",
  isDefault: false,
};

export default function AccountPage() {
  const { user, setUser, authLoading, openAuthDialog } = useAuth();
  const { showToast, favorites } = useStore();
  const [accountLoaded, setAccountLoaded] = useState(false);
  const [accountReload, setAccountReload] = useState(0);
  const [accountSaving, setAccountSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [profileName, setProfileName] = useState(user?.name ?? "");
  const [profilePhone, setProfilePhone] = useState(user?.phone ?? "");
  const [accountView, setAccountView] = useState<AccountView>("overview");
  const [editingProfile, setEditingProfile] = useState(false);
  const [addresses, setAddresses] = useState<DeliveryAddress[]>([]);
  const [showAddressTypePicker, setShowAddressTypePicker] = useState(false);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addressDraft, setAddressDraft] = useState<AddressDraft>(emptyAddress);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [orders, setOrders] = useState<CheckoutOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [ordersReload, setOrdersReload] = useState(0);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [confirmCancelOrderId, setConfirmCancelOrderId] = useState<string | null>(null);
  const [orderActionError, setOrderActionError] = useState<string | null>(null);
  const userId = user?.id;

  useEffect(() => {
    if (authLoading || !userId) return;
    let active = true;
    getAccountProfile().then((profile) => {
      if (!active) return;
      setProfileName(profile.user.name);
      setProfilePhone(profile.user.phone ?? "");
      setAddresses(profile.addresses);
      setUser(profile.user);
      setAccountLoaded(true);
      setError(null);
    }).catch((loadError) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "We couldn’t load your account details.");
    });
    return () => { active = false; };
  }, [authLoading, userId, accountReload, setUser]);

  useEffect(() => {
    if (authLoading || !userId || (accountView !== "orders" && accountView !== "overview")) return;
    let active = true;
    getAccountOrders().then((result) => {
      if (active) {
        setOrders(result.orders);
        setOrdersError(null);
        void getAccountProfile().then((profile) => { if (active) setAddresses(profile.addresses); }).catch(() => undefined);
      }
    }).catch((loadError) => {
      if (active) setOrdersError(loadError instanceof Error ? loadError.message : "We couldn’t load your orders.");
    }).finally(() => { if (active) setOrdersLoading(false); });
    return () => { active = false; };
  }, [authLoading, userId, accountView, ordersReload]);

  function showOrders() {
    setOrdersLoading(true);
    setAccountView("orders");
  }

  async function cancelOrder(order: CheckoutOrder) {
    setCancellingOrderId(order.id);
    setOrderActionError(null);
    try {
      const result = await cancelAccountOrder(order.id);
      setOrders((current) => current.map((item) => item.id === order.id ? result.order : item));
      setConfirmCancelOrderId(null);
      setNotice(`Order ${order.orderNumber} was cancelled.`);
    } catch (cancelError) {
      setOrderActionError(cancelError instanceof Error ? cancelError.message : "We couldn’t cancel this order. Please try again.");
    } finally {
      setCancellingOrderId(null);
    }
  }

  async function signOut() {
    setSigningOut(true);
    setError(null);
    try {
      await logOut();
      setUser(null);
      setNotice("You’ve been signed out.");
      showToast("You’ve been signed out.");
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : "We couldn’t sign you out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  async function persistAccount(nextName: string, nextPhone: string, nextAddresses: DeliveryAddress[], successMessage: string) {
    setAccountSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateAccountProfile({ name: nextName, phone: nextPhone, addresses: nextAddresses });
      setProfileName(updated.user.name);
      setProfilePhone(updated.user.phone ?? "");
      setAddresses(updated.addresses);
      setUser(updated.user);
      setNotice(successMessage);
      setEditingProfile(false);
      setShowAddressTypePicker(false);
      setShowAddressForm(false);
      setEditingAddressId(null);
      setAddressDraft(emptyAddress);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "We couldn’t save your details. Please try again.");
    } finally {
      setAccountSaving(false);
    }
  }

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void persistAccount(profileName, profilePhone, addresses, "Your details are up to date.");
  }

  function cancelProfileEdit() {
    setProfileName(user?.name ?? "");
    setProfilePhone(user?.phone ?? "");
    setEditingProfile(false);
    setError(null);
  }

  function saveAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address: DeliveryAddress = {
      id: editingAddressId ?? crypto.randomUUID(),
      ...addressDraft,
      isDefault: addresses.length === 0 || addressDraft.isDefault,
    };
    const nextAddresses = editingAddressId
      ? addresses.map((saved) => saved.id === editingAddressId ? address : { ...saved, isDefault: address.isDefault ? false : saved.isDefault })
      : [...addresses.map((saved) => ({ ...saved, isDefault: address.isDefault ? false : saved.isDefault })), address];
    void persistAccount(profileName, profilePhone, nextAddresses, "Delivery address saved.");
  }

  function editAddress(address: DeliveryAddress) {
    const { id, ...draft } = address;
    setEditingAddressId(id);
    setAddressDraft(draft);
    setShowAddressTypePicker(false);
    setShowAddressForm(true);
    setNotice(null);
    setError(null);
  }

  function removeAddress(id: string) {
    const nextAddresses = addresses.filter((address) => address.id !== id);
    if (nextAddresses.length > 0 && !nextAddresses.some((address) => address.isDefault)) nextAddresses[0] = { ...nextAddresses[0], isDefault: true };
    void persistAccount(profileName, profilePhone, nextAddresses, "Delivery address removed.");
  }

  function makeDefaultAddress(id: string) {
    const nextAddresses = addresses.map((address) => ({ ...address, isDefault: address.id === id }));
    void persistAccount(profileName, profilePhone, nextAddresses, "Default delivery address updated.");
  }

  function updateAddressField(field: keyof AddressDraft, value: string | boolean) {
    setAddressDraft((current) => ({ ...current, [field]: value }));
  }

  function beginAddingAddress() {
    setAccountView("addresses");
    setEditingAddressId(null);
    setAddressDraft({ ...emptyAddress, recipient: profileName, phone: profilePhone, isDefault: addresses.length === 0 });
    setShowAddressForm(false);
    setShowAddressTypePicker(true);
    setNotice(null);
    setError(null);
  }

  function chooseAddressType(label: DeliveryAddress["label"]) {
    setAddressDraft((current) => ({ ...current, label }));
    setShowAddressTypePicker(false);
    setShowAddressForm(true);
  }

  const initials = (profileName.trim().split(/\s+/).map((part) => part[0]).join("").slice(0, 2) || "K").toUpperCase();
  const favoriteProducts = favorites.map((id) => storeProducts.find((product) => product.id === id)).filter((product) => product !== undefined).slice(0, 3);
  const primaryAddress = addresses.find((address) => address.isDefault) ?? addresses[0];
  const formatMoney = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);

  const activeOrder = orders[0];
  const activeOrderItem = activeOrder?.items[0];
  const activeOrderProduct = activeOrderItem ? storeProducts.find((product) => product.id === activeOrderItem.productId) : undefined;

  return <main className="account-page section-shell">
    <div className={`account-page-heading ${user ? "is-signed-in" : "is-guest"}`}>
      {user && <div className="account-heading-person">
        <span className="account-avatar" aria-hidden="true">{initials}</span>
        <div><strong>{profileName || user.name}</strong><span>{user.email}</span></div>
        <button type="button" className="account-signout" onClick={signOut} disabled={signingOut}>{signingOut ? "Signing out…" : "Sign out"}</button>
      </div>}
      <div className="account-heading-copy"><p className="eyebrow">YOUR KORA ACCOUNT</p><h1>My account</h1><p>Manage your orders, addresses, profile and wishlist.</p>{user && <div className="account-heading-stats" aria-label="Account summary"><span><strong>{orders.length}</strong> {orders.length === 1 ? "order" : "orders"}</span><span><strong>{addresses.length}</strong> {addresses.length === 1 ? "saved address" : "saved addresses"}</span><span><strong>{favorites.length}</strong> saved {favorites.length === 1 ? "piece" : "pieces"}</span></div>}</div>
    </div>
    {notice && <p className="login-notice account-alert account-alert-success" role="status">{notice}</p>}
    {error && <p className="form-error account-alert account-alert-error" role="alert">{error}</p>}

    {authLoading ? <div className="account-loading-layout" role="status" aria-label="Loading your account">
      <div className="account-loading-person"><i /><i /><i /></div><div className="account-loading-tabs"><i /><i /><i /><i /></div><div className="account-loading-cards"><i /><i /><i /></div>
      <span className="sr-only">Checking your account…</span>
    </div> : !user ? <section className="account-guest-panel">
      <span className="account-avatar" aria-hidden="true"><UserRound size={21} /></span>
      <p className="eyebrow">YOUR KORA</p>
      <h2>Good to have you here.</h2>
      <p>Sign in to manage your personal details, delivery addresses, and orders.</p>
      <button type="button" className="button-dark" onClick={() => openAuthDialog({ message: "Sign in to manage your KORA account." })}>Sign in to your account <ArrowRight size={15} /></button>
    </section> : <div className="account-dashboard">
      <nav className="account-navigation account-tabs" aria-label="Account sections" role="tablist">
        <button type="button" role="tab" aria-selected={accountView === "overview"} className={accountView === "overview" ? "active" : ""} onClick={() => setAccountView("overview")}><Home size={17} /> Overview</button>
        <button type="button" role="tab" aria-selected={accountView === "orders"} className={accountView === "orders" ? "active" : ""} onClick={showOrders}><Package size={17} /> Orders</button>
        <button type="button" role="tab" aria-selected={accountView === "addresses"} className={accountView === "addresses" ? "active" : ""} onClick={() => setAccountView("addresses")}><MapPin size={17} /> Addresses <span>{accountLoaded ? addresses.length : "—"}</span></button>
        <button type="button" role="tab" aria-selected={accountView === "details"} className={accountView === "details" ? "active" : ""} onClick={() => setAccountView("details")}><UserRound size={17} /> Profile</button>
      </nav>

      <div className="account-main-panel" role="tabpanel">
        {accountView === "overview" ? <section className="account-overview" aria-label="Account overview">
          <div className="account-overview-grid">
            <article className="account-overview-card account-overview-recent-order">
              <div className="account-overview-card-heading"><div><span className="eyebrow">ORDERS &amp; AFTERCARE</span><h2>Recent order</h2></div><button type="button" className="account-overview-link" onClick={showOrders}>View all orders <ArrowRight size={14} /></button></div>
              {ordersLoading ? <div className="account-overview-loading" role="status">Loading recent orders…</div> : ordersError ? <div className="account-overview-empty"><p>{ordersError}</p><button type="button" className="account-overview-link" onClick={() => { setOrdersLoading(true); setOrdersReload((value) => value + 1); }}>Try again <ArrowRight size={14} /></button></div> : activeOrder && activeOrderItem ? <div className="account-overview-order-body">
                <div className="account-overview-order-image">{activeOrderProduct ? <Image src={activeOrderProduct.image} alt={activeOrderProduct.alt} fill sizes="150px" /> : <Package size={24} />}</div>
                <div className="account-overview-order-copy"><div className="account-overview-order-meta"><span>{activeOrder.orderNumber}</span><small>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(activeOrder.createdAt))}</small></div><h3>{activeOrderItem.name}</h3><p>Size {activeOrderItem.size} <span>·</span> Qty {activeOrderItem.quantity}</p><div className="account-overview-order-actions"><strong>{formatMoney(activeOrder.totalPaise)}</strong><span className={`account-order-pill ${activeOrder.status === "paid" ? "is-confirmed" : "is-test"}`}>{activeOrder.status === "test_paid" ? "Test payment" : activeOrder.status === "stock_review" ? "Being reviewed" : "Confirmed"}</span><button type="button" className="account-overview-invoice" onClick={() => downloadOrderReceipt(activeOrder)}>{activeOrder.status === "test_paid" ? "Test receipt" : "Bill / receipt"}</button></div></div>
              </div> : <div className="account-overview-empty account-overview-order-empty"><span className="account-empty-order-icon"><Package size={22} /></span><div><strong>Your next favourite pair starts here.</strong><p>Your paid orders and their updates will appear here.</p><Link href="/jeans" className="account-overview-link">Explore the collection <ArrowRight size={14} /></Link></div></div>}
            </article>

            <article className="account-overview-card account-overview-address">
              <div className="account-overview-card-heading"><div><span className="eyebrow">DELIVERY</span><h2>Delivery address</h2></div><button type="button" className="account-overview-link" onClick={() => setAccountView("addresses")}>{addresses.length ? "Manage addresses" : "Add address"} <ArrowRight size={14} /></button></div>
              {!accountLoaded ? <div className="account-overview-loading" role="status">Loading saved address…</div> : primaryAddress ? <div className="account-overview-address-copy"><MapPin size={19} /><div><strong>{primaryAddress.label}</strong><p>{primaryAddress.line1}{primaryAddress.line2 ? `, ${primaryAddress.line2}` : ""}<br />{primaryAddress.city}, {primaryAddress.state} — {primaryAddress.pincode}</p>{primaryAddress.isDefault && <span className="account-default-label"><Check size={12} /> Default</span>}</div></div> : <div className="account-overview-empty"><p>No delivery address saved yet.</p><button type="button" className="account-overview-link" onClick={beginAddingAddress}>Add your first address <ArrowRight size={14} /></button></div>}
            </article>

            <article className="account-overview-card account-overview-profile">
              <div className="account-overview-card-heading"><div><span className="eyebrow">YOUR PROFILE</span><h2>Personal contact</h2></div><button type="button" className="account-overview-link" onClick={() => setAccountView("details")}><Pencil size={13} /> Edit</button></div>
              <dl className="account-overview-profile-list"><div><dt>Full name</dt><dd>{profileName || user.name}</dd></div><div><dt>Email address</dt><dd>{user.email}</dd></div><div><dt>Mobile number</dt><dd>{profilePhone || "Add a mobile number"}</dd></div></dl>
            </article>

            <article className="account-overview-card account-overview-wishlist">
              <div className="account-overview-card-heading"><div><span className="eyebrow">SAVED FOR LATER</span><h2>My wishlist <small>({favorites.length})</small></h2></div><Link href="/saved" className="account-overview-link">View wishlist <ArrowRight size={14} /></Link></div>
              {favoriteProducts.length ? <Link href="/saved" className="account-wishlist-preview" aria-label={`View ${favorites.length} saved items`}>
                {favoriteProducts.map((product) => <span className="account-wishlist-image" key={product.id}><Image src={product.image} alt={product.alt} fill sizes="120px" /></span>)}
                <span className="account-wishlist-count"><strong>{favorites.length} saved {favorites.length === 1 ? "item" : "items"}</strong><small>Denim pieces you’ve saved.</small></span>
              </Link> : <div className="account-overview-empty"><p>Your saved pieces will be waiting here.</p><Link href="/jeans" className="account-overview-link">Find a fit <ArrowRight size={14} /></Link></div>}
            </article>
          </div>
        </section> : accountView === "addresses" && !accountLoaded ? <section className="account-view" aria-labelledby="account-addresses-heading">
          <div className="account-content-heading"><div><p className="eyebrow">DELIVERY DETAILS</p><h3 id="account-addresses-heading">Saved addresses</h3><p>Your saved delivery locations.</p></div></div>
          <div className="account-page-message" role="status">{error ? "Your addresses couldn’t be loaded." : "Loading your saved addresses…"}</div>
          {error && <button type="button" className="button-light account-retry" onClick={() => setAccountReload((current) => current + 1)}>Try again</button>}
        </section> : accountView === "details" ? <section className="account-view" aria-labelledby="account-profile-heading">
          <div className="account-content-heading"><div><p className="eyebrow">YOUR PROFILE</p><h3 id="account-profile-heading">Personal details</h3><p>Keep your contact information current for delivery.</p></div>{!editingProfile && <button type="button" className="account-edit-profile" onClick={() => setEditingProfile(true)}><Pencil size={14} /> Edit</button>}</div>
          {editingProfile ? <form className="account-form" onSubmit={saveProfile}>
            <label><span>Full name</span><input required minLength={2} maxLength={80} autoComplete="name" value={profileName} onChange={(event) => setProfileName(event.currentTarget.value)} /></label>
            <label><span>Mobile number</span><input required type="tel" pattern="(?:\+?91[\s-]?)?[6-9][0-9]{9}" maxLength={20} autoComplete="tel" placeholder="10-digit mobile number" title="Enter a valid 10-digit Indian mobile number. +91 is optional." value={profilePhone} onChange={(event) => setProfilePhone(event.currentTarget.value)} /></label>
            <label><span>Email address</span><input type="email" value={user.email} readOnly disabled /></label>
            <div className="account-form-actions"><button type="submit" className="button-dark" disabled={accountSaving}>{accountSaving ? "Saving…" : "Save changes"}<ArrowRight size={15} /></button><button type="button" className="account-cancel-edit" onClick={cancelProfileEdit}>Cancel</button></div>
          </form> : <div className="profile-detail-list">
            <div><span>Full name</span><strong>{profileName || "—"}</strong></div>
            <div><span>Email address</span><strong>{user.email}</strong><small>Used to sign in to your account</small></div>
            <div><span>Mobile number</span><strong>{profilePhone || "Add a mobile number"}</strong></div>
          </div>}
          <div className="account-profile-note"><Phone size={16} /><p>Your mobile number helps us reach you about delivery.</p></div>
        </section> : accountView === "addresses" ? <section className="account-view" aria-labelledby="account-addresses-heading">
          <div className="account-content-heading"><div><p className="eyebrow">DELIVERY DETAILS</p><h3 id="account-addresses-heading">Saved addresses</h3><p>Choose where your next KORA pair should go.</p></div><button type="button" className="account-add-address" disabled={addresses.length >= 10} title={addresses.length >= 10 ? "You can save up to 10 addresses." : undefined} onClick={beginAddingAddress}><Plus size={15} /> Add address</button></div>
          {showAddressTypePicker && <div className="address-type-picker">
            <div><p className="eyebrow">{editingAddressId ? "CHANGE ADDRESS TYPE" : "NEW DELIVERY ADDRESS"}</p><h4>Where should we save it?</h4></div>
            <div className="address-type-options" role="group" aria-label="Choose an address type">
              <button type="button" className="address-type-option" onClick={() => chooseAddressType("Home")}><Home size={19} /><span>Home</span></button>
              <button type="button" className="address-type-option" onClick={() => chooseAddressType("Work")}><Briefcase size={19} /><span>Work</span></button>
              <button type="button" className="address-type-option" onClick={() => chooseAddressType("Other")}><MapPin size={19} /><span>Other</span></button>
            </div>
            <button type="button" className="address-picker-cancel" onClick={() => { setShowAddressTypePicker(false); setShowAddressForm(Boolean(editingAddressId)); }}>Cancel</button>
          </div>}
          {addresses.length === 0 && !showAddressForm && !showAddressTypePicker && <div className="account-address-empty"><MapPin size={18} /><p>No delivery addresses yet.</p><span>Add one for a smoother delivery next time.</span></div>}
          <div className="account-address-list">{addresses.map((address) => <article className="account-address-card" key={address.id}>
            <div className="account-address-card-top"><div><strong>{address.recipient}</strong><span className="account-address-type-label">{address.label}</span>{address.isDefault && <span className="account-default-label"><Check size={12} /> Default</span>}</div><button type="button" className="account-edit-address" onClick={() => editAddress(address)} aria-label={`Edit address for ${address.recipient}`}><Pencil size={14} /></button></div>
            <p>{address.line1}{address.line2 ? `, ${address.line2}` : ""}<br />{address.city}, {address.state} {address.pincode}{address.landmark ? <><br />Near {address.landmark}</> : null}</p>
            <span className="account-address-phone">{address.phone}</span>
            <div className="account-address-actions">{!address.isDefault && <button type="button" onClick={() => makeDefaultAddress(address.id)} disabled={accountSaving}>Make default</button>}<button type="button" onClick={() => removeAddress(address.id)} disabled={accountSaving}>Remove</button></div>
          </article>)}</div>
          {showAddressForm && <form className="address-form" onSubmit={saveAddress}>
            <div className="address-form-heading"><div><p className="eyebrow">{addressDraft.label} ADDRESS</p><h4>{editingAddressId ? "Edit delivery details" : "Delivery details"}</h4></div><div className="address-form-heading-actions"><button type="button" className="address-change-type" onClick={() => { setShowAddressForm(false); setShowAddressTypePicker(true); }}>Change type</button><button type="button" onClick={() => { setShowAddressForm(false); setShowAddressTypePicker(false); setEditingAddressId(null); setAddressDraft(emptyAddress); }} aria-label="Cancel address edit"><X size={15} /></button></div></div>
            <label><span>Recipient name</span><input required minLength={2} maxLength={80} autoComplete="name" value={addressDraft.recipient} onChange={(event) => updateAddressField("recipient", event.currentTarget.value)} /></label>
            <label><span>Mobile number</span><input required type="tel" pattern="(?:\+?91[\s-]?)?[6-9][0-9]{9}" maxLength={20} autoComplete="tel" placeholder="10-digit mobile number" value={addressDraft.phone} onChange={(event) => updateAddressField("phone", event.currentTarget.value)} /></label>
            <label><span>Address</span><input required minLength={3} maxLength={120} autoComplete="address-line1" placeholder="House / flat, street, area" value={addressDraft.line1} onChange={(event) => updateAddressField("line1", event.currentTarget.value)} /></label>
            <label><span>Apartment, suite, etc. <small>Optional</small></span><input maxLength={120} autoComplete="address-line2" value={addressDraft.line2} onChange={(event) => updateAddressField("line2", event.currentTarget.value)} /></label>
            <div className="address-form-row"><label><span>City</span><input required minLength={2} maxLength={60} autoComplete="address-level2" value={addressDraft.city} onChange={(event) => updateAddressField("city", event.currentTarget.value)} /></label><label><span>State</span><input required minLength={2} maxLength={60} autoComplete="address-level1" value={addressDraft.state} onChange={(event) => updateAddressField("state", event.currentTarget.value)} /></label></div>
            <div className="address-form-row"><label><span>PIN code</span><input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" value={addressDraft.pincode} onChange={(event) => updateAddressField("pincode", event.currentTarget.value.replace(/\D/g, "").slice(0, 6))} /></label><label><span>Landmark <small>Optional</small></span><input maxLength={80} value={addressDraft.landmark} onChange={(event) => updateAddressField("landmark", event.currentTarget.value)} /></label></div>
            <label className="address-default-toggle"><input type="checkbox" checked={addressDraft.isDefault} onChange={(event) => updateAddressField("isDefault", event.currentTarget.checked)} /><span>Use as my default delivery address</span></label>
            <button type="submit" className="button-dark full-width" disabled={accountSaving}>{accountSaving ? "Saving address…" : editingAddressId ? "Save address" : "Add address"}<ArrowRight size={15} /></button>
          </form>}
        </section> : <section className="account-view account-orders-view" aria-labelledby="account-orders-heading">
          <div className="account-content-heading"><div><p className="eyebrow">ORDERS &amp; AFTERCARE</p><h3 id="account-orders-heading">Your orders</h3><p>Purchases and the care around them, all in one place.</p></div></div>
          {ordersLoading ? <div className="account-page-message" role="status">Loading your orders…</div> : ordersError ? <div className="account-page-message"><p>{ordersError}</p><button type="button" className="text-link" onClick={() => { setOrdersLoading(true); setOrdersReload((value) => value + 1); }}>Try again</button></div> : orders.length === 0 ? <div className="orders-empty-state"><span className="orders-coming-label">YOUR KORA / ORDERS</span><h4>Your first order will feel right at home.</h4><p>Completed payments appear here. Unpaid or failed payment attempts are not placed orders.</p><Link href="/jeans" className="button-dark">Explore the collection <ArrowRight size={15} /></Link></div> : <div className="customer-order-list">{orders.map((order) => <article className="customer-order-card" key={order.id}><header><div><span className="orders-coming-label">{order.orderNumber}</span><small>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(order.createdAt))}</small></div><strong className={`customer-order-status status-${order.status}`}>{order.status === "test_paid" ? "Test payment · not a real order" : order.status === "paid" ? "Confirmed" : "Being reviewed"}</strong></header><div className="customer-order-items">{order.items.map((item) => <div key={`${item.productId}-${item.size}`}><span>{item.name}<small>Size {item.size} · Qty {item.quantity}</small></span><strong>{new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(item.unitPricePaise * item.quantity / 100)}</strong></div>)}</div><footer><span>Delivering to {order.address.recipient}, {order.address.city} · {order.address.pincode}</span><strong>{new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(order.totalPaise / 100)}</strong></footer><div className="customer-order-actions"><button type="button" className="customer-order-receipt" onClick={() => downloadOrderReceipt(order)}>{order.status === "test_paid" ? "Download test receipt" : "Download bill / receipt"}</button>{order.status === "test_paid" && (confirmCancelOrderId === order.id ? <><p>Cancel this test order? No real purchase was made.</p><button className="customer-order-confirm" type="button" disabled={cancellingOrderId === order.id} onClick={() => void cancelOrder(order)}>{cancellingOrderId === order.id ? "Cancelling…" : "Confirm cancellation"}</button><button className="customer-order-keep" type="button" disabled={cancellingOrderId === order.id} onClick={() => { setConfirmCancelOrderId(null); setOrderActionError(null); }}>Keep order</button></> : <button className="customer-order-cancel-link" type="button" onClick={() => { setConfirmCancelOrderId(order.id); setOrderActionError(null); }}>Cancel test order</button>)}{orderActionError && confirmCancelOrderId === order.id && <p className="form-error" role="alert">{orderActionError}</p>}</div></article>)}</div>}
        </section>}
      </div>
    </div>}
  </main>;
}
