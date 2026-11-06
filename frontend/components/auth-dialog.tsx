"use client";

import { ArrowRight, Briefcase, Check, Eye, EyeOff, Home, LockKeyhole, Mail, MapPin, Pencil, Phone, Plus, Trash2, UserRound, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";

import { useAuth } from "@/components/auth-context";
import KoraLogo from "@/components/kora-logo";
import { useStore } from "@/components/store-context";
import { getAccountProfile, getAuthProviders, getGoogleAuthUrl, logIn, logOut, signUp, updateAccountProfile, type AuthProviders, type DeliveryAddress } from "@/lib/api";

type Mode = "login" | "signup";
type AddressDraft = Omit<DeliveryAddress, "id">;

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

export default function AuthDialog() {
  const { authDialogOpen } = useAuth();
  return authDialogOpen ? <OpenAuthDialog /> : null;
}

function OpenAuthDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { user, setUser, authLoading, authDialogOpen, authDialogMessage, closeAuthDialog, completeSignIn } = useAuth();
  const { showToast } = useStore();
  const [mode, setMode] = useState<Mode>("login");
  const [providers, setProviders] = useState<AuthProviders>({ google: false });
  const [providerStatus, setProviderStatus] = useState<"loading" | "ready">("loading");
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(authDialogMessage);
  const [notice, setNotice] = useState<string | null>(null);
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountLoaded, setAccountLoaded] = useState(false);
  const [accountReload, setAccountReload] = useState(0);
  const [accountSaving, setAccountSaving] = useState(false);
  const [profileName, setProfileName] = useState(user?.name ?? "");
  const [profilePhone, setProfilePhone] = useState(user?.phone ?? "");
  const [accountView, setAccountView] = useState<"details" | "addresses">("details");
  const [editingProfile, setEditingProfile] = useState(false);
  const [addresses, setAddresses] = useState<DeliveryAddress[]>([]);
  const [showAddressTypePicker, setShowAddressTypePicker] = useState(false);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addressDraft, setAddressDraft] = useState<AddressDraft>(emptyAddress);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (authDialogOpen) {
      document.body.classList.add("is-locked");
      if (!dialog.open) dialog.showModal();
    } else {
      document.body.classList.remove("is-locked");
      if (dialog.open) dialog.close();
    }

    return () => document.body.classList.remove("is-locked");
  }, [authDialogOpen]);

  useEffect(() => {
    if (!authDialogOpen) return;
    let active = true;
    getAuthProviders().then((result) => {
      if (active) {
        setProviders(result);
        setProviderStatus("ready");
      }
    }).catch(() => {
      if (active) setProviderStatus("ready");
    });

    return () => { active = false; };
  }, [authDialogOpen]);

  useEffect(() => {
    if (!authDialogOpen || !user) return;
    let active = true;
    setAccountLoading(true);
    setAccountLoaded(false);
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
    }).finally(() => {
      if (active) setAccountLoading(false);
    });
    return () => { active = false; };
  }, [authDialogOpen, user?.id, accountReload, setUser]);

  function updateField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function returnPath() {
    if (typeof window === "undefined") return "/";
    return `${window.location.pathname}${window.location.search}${window.location.hash}`;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const signedIn = mode === "signup"
        ? await signUp(form)
        : await logIn({ email: form.email, password: form.password });
      completeSignIn(signedIn);
      showToast(mode === "signup" ? `Welcome, ${signedIn.name}.` : "You’re signed in.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "We couldn’t sign you in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function signOut() {
    setLoading(true);
    try {
      await logOut();
      setUser(null);
      setNotice("You’ve been signed out.");
    } catch {
      setError("We couldn’t sign you out. Please try again.");
    } finally {
      setLoading(false);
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

  return <dialog
    ref={dialogRef}
    className={user ? "auth-dialog account-drawer" : "auth-dialog"}
    aria-labelledby="auth-dialog-title"
    onCancel={(event) => { event.preventDefault(); closeAuthDialog(); }}
    onClose={closeAuthDialog}
    onClick={(event) => { if (event.target === event.currentTarget) closeAuthDialog(); }}
  >
    <div className="auth-dialog-content">
      <div className="auth-dialog-topline">
        <KoraLogo className="auth-dialog-wordmark" />
        <button type="button" className="auth-dialog-close" onClick={closeAuthDialog} aria-label="Close sign-in dialog" autoFocus><X size={18} /></button>
      </div>

      {user ? <section className="auth-dialog-body signed-in-state account-drawer-body">
        <div className="account-page-heading">
          <div><p className="eyebrow">YOUR KORA / ACCOUNT</p><h2 id="auth-dialog-title">Your account</h2></div>
          <p>Personal details and delivery addresses, in one place.</p>
        </div>
        {notice && <p className="login-notice account-alert account-alert-success" role="status">{notice}</p>}
        {error && <p className="form-error account-alert account-alert-error" role="alert">{error}</p>}
        {accountLoading ? <p className="account-loading" role="status">Loading your details…</p> : !accountLoaded ? <button type="button" className="button-light account-retry" onClick={() => setAccountReload((current) => current + 1)}>Try loading your account again</button> : <div className="account-dashboard">
          <aside className="account-sidebar">
            <div className="account-identity">
              <span className="account-avatar" aria-hidden="true">{(profileName.trim().split(/\s+/).map((part) => part[0]).join("").slice(0, 2) || "K").toUpperCase()}</span>
              <strong>{profileName}</strong>
              <span>{user.email}</span>
            </div>
            <nav className="account-navigation" aria-label="Account sections">
              <button type="button" className={accountView === "details" ? "active" : ""} aria-pressed={accountView === "details"} onClick={() => setAccountView("details")}><UserRound size={16} /> Personal details</button>
              <button type="button" className={accountView === "addresses" ? "active" : ""} aria-pressed={accountView === "addresses"} onClick={() => setAccountView("addresses")}><MapPin size={16} /> Addresses <span>{addresses.length}</span></button>
            </nav>
            <div className="account-rail-footer"><span>Signed in to KORA</span><button type="button" className="account-signout" onClick={signOut} disabled={loading}>{loading ? "Signing out…" : "Sign out"}</button></div>
          </aside>

          <div className="account-main-panel">
            {accountView === "details" ? <section className="account-view" aria-labelledby="account-profile-heading">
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
            </section> : <section className="account-view" aria-labelledby="account-addresses-heading">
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
            </section>}
          </div>
        </div>}
      </section> : authLoading ? <section className="auth-dialog-body">
        <p className="eyebrow">Your account</p>
        <h2 id="auth-dialog-title">Checking your account…</h2>
      </section> : <section className="auth-dialog-body">
        <p className="eyebrow">A good fit, made easier.</p>
        <h2 id="auth-dialog-title">{mode === "login" ? "Welcome back." : "Make yourself at home."}</h2>
        <p className="login-intro">{mode === "login" ? "Sign in to keep your bag and saved pairs close." : "Create an account to save your fits and pick up where you left off."}</p>

        {notice && <p className="login-notice" role="status">{notice}</p>}
        <div className="social-login-options">
          {providers.google
            ? <a href={getGoogleAuthUrl(returnPath())} className="social-login-button"><GoogleMark /> Continue with Google</a>
            : <button type="button" className="social-login-button disabled" disabled title="Add Google OAuth credentials to the backend environment to enable this option"><GoogleMark />{providerStatus === "loading" ? "Checking Google sign-in…" : "Continue with Google"}</button>}
        </div>
        {!providers.google && providerStatus === "ready" && <p className="provider-setup-note">Google sign-in will be available once the store&apos;s OAuth credentials are configured.</p>}
        <div className="login-divider"><span>or use your email</span></div>

        <form className="login-form" onSubmit={submit}>
          {mode === "signup" && <label><span>Your name</span><div className="login-input-wrap"><UserRound size={15} /><input required minLength={2} maxLength={80} autoComplete="name" placeholder="Name" value={form.name} onChange={(event) => updateField("name", event.currentTarget.value)} /></div></label>}
          <label><span>Email address</span><div className="login-input-wrap"><Mail size={15} /><input required type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={(event) => updateField("email", event.currentTarget.value)} /></div></label>
          {mode === "signup" && <label><span>Mobile number</span><div className="login-input-wrap"><Phone size={15} /><input required type="tel" pattern="(?:\+?91[\s-]?)?[6-9][0-9]{9}" maxLength={20} autoComplete="tel" placeholder="10-digit Indian mobile number" title="Enter a valid 10-digit Indian mobile number. +91 is optional." value={form.phone} onChange={(event) => updateField("phone", event.currentTarget.value)} /></div><small className="login-field-hint">Used for delivery updates. Enter 10 digits; +91 is optional.</small></label>}
          <label><span>Password</span><div className="login-input-wrap"><LockKeyhole size={15} /><input required type={showPassword ? "text" : "password"} minLength={8} maxLength={128} autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="At least 8 characters" value={form.password} onChange={(event) => updateField("password", event.currentTarget.value)} /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((show) => !show)}>{showPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button></div></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="button-dark full-width login-submit" disabled={loading}>{loading ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}<ArrowRight size={16} /></button>
        </form>

        <p className="login-switch">{mode === "login" ? "New to KORA?" : "Already have an account?"}<button type="button" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(null); setNotice(null); }}>{mode === "login" ? "Create an account" : "Sign in"}</button></p>
      </section>}
    </div>
  </dialog>;
}

function GoogleMark() {
  return <svg viewBox="0 0 48 48" aria-hidden="true" className="google-mark"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(4 4) scale(.82)"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.74 7.18l7.66 5.94c4.47-4.13 7.12-10.2 7.12-17.59Z"/><path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.97 23.97 0 0 0 0 21.56l7.98-6.19Z" transform="translate(4 4) scale(.82)"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.86l-7.66-5.94c-2.13 1.43-4.86 2.3-8.25 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" transform="translate(4 4) scale(.82)"/></svg>;
}
