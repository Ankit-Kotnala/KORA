"use client";

import Link from "next/link";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Phone, UserRound, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";

import { useAuth } from "@/components/auth-context";
import KoraLogo from "@/components/kora-logo";
import { useStore } from "@/components/store-context";
import { getAuthProviders, getGoogleAuthUrl, logIn, signUp, type AuthProviders } from "@/lib/api";

type Mode = "login" | "signup";

export default function AuthDialog() {
  const { authDialogOpen } = useAuth();
  return authDialogOpen ? <OpenAuthDialog /> : null;
}

function OpenAuthDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { user, authLoading, authDialogOpen, authDialogMessage, closeAuthDialog, completeSignIn } = useAuth();
  const { showToast } = useStore();
  const [mode, setMode] = useState<Mode>("login");
  const [providers, setProviders] = useState<AuthProviders>({ google: false });
  const [providerStatus, setProviderStatus] = useState<"loading" | "ready">("loading");
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  return <dialog
    ref={dialogRef}
    className="auth-dialog"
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

      {user ? <section className="auth-dialog-body signed-in-state">
        <p className="eyebrow">YOUR KORA</p>
        <h2 id="auth-dialog-title">You’re signed in.</h2>
        <p className="login-intro">Your personal details, addresses, and order information are together on your account page.</p>
        <Link href="/account" className="button-dark full-width" onClick={closeAuthDialog}>Go to your account <ArrowRight size={15} /></Link>
      </section> : authLoading ? <section className="auth-dialog-body">
        <p className="eyebrow">Your account</p>
        <h2 id="auth-dialog-title">Checking your account…</h2>
      </section> : <section className="auth-dialog-body">
        <p className="eyebrow">A good fit, made easier.</p>
        <h2 id="auth-dialog-title">{mode === "login" ? "Welcome back." : "Make yourself at home."}</h2>
        <p className="login-intro">{mode === "login" ? "Sign in to keep your bag and saved pairs close." : "Create an account to save your fits and pick up where you left off."}</p>

        {authDialogMessage && <p className="login-notice" role="status">{authDialogMessage}</p>}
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

        <p className="login-switch">{mode === "login" ? "New to KORA?" : "Already have an account?"}<button type="button" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(null); }}>{mode === "login" ? "Create an account" : "Sign in"}</button></p>
        <p className="login-terms">By continuing, you agree to KORA&apos;s terms and privacy policy.</p>
      </section>}
    </div>
  </dialog>;
}

function GoogleMark() {
  return <svg className="google-mark" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6c4.52-4.18 7.07-10.33 7.07-17.65z"/><path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.2a23.96 23.96 0 0 0 0 21.58l7.98-6.2z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.2C6.51 42.62 14.62 48 24 48z"/></svg>;
}
