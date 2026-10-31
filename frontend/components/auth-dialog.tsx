"use client";

import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";

import { useAuth } from "@/components/auth-context";
import { useStore } from "@/components/store-context";
import { getAuthProviders, getGoogleAuthUrl, logIn, logOut, signUp, type AuthProviders } from "@/lib/api";

type Mode = "login" | "signup";

export default function AuthDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { user, setUser, authLoading, authDialogOpen, authDialogMessage, closeAuthDialog, completeSignIn } = useAuth();
  const { showToast } = useStore();
  const [mode, setMode] = useState<Mode>("login");
  const [providers, setProviders] = useState<AuthProviders>({ google: false });
  const [providerStatus, setProviderStatus] = useState<"loading" | "ready">("loading");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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
    setError(authDialogMessage);
    setNotice(null);
    setMode("login");
    setProviderStatus("loading");

    getAuthProviders().then((result) => {
      if (active) {
        setProviders(result);
        setProviderStatus("ready");
      }
    }).catch(() => {
      if (active) setProviderStatus("ready");
    });

    return () => { active = false; };
  }, [authDialogOpen, authDialogMessage]);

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
        <span className="auth-dialog-wordmark">FORM/01</span>
        <button type="button" className="auth-dialog-close" onClick={closeAuthDialog} aria-label="Close sign-in dialog" autoFocus><X size={18} /></button>
      </div>

      {user ? <section className="auth-dialog-body signed-in-state">
        <p className="eyebrow">Your account</p>
        <h2 id="auth-dialog-title">Good to have you here.</h2>
        <p className="login-intro">Signed in as <strong>{user.email}</strong>. Your saved pairs and bag are ready.</p>
        {notice && <p className="login-notice" role="status">{notice}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="button" className="button-dark full-width" onClick={closeAuthDialog}>Continue shopping <ArrowRight size={16} /></button>
        <button type="button" className="login-signout" onClick={signOut} disabled={loading}>{loading ? "Signing out…" : "Sign out"}</button>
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
          <label><span>Password</span><div className="login-input-wrap"><LockKeyhole size={15} /><input required type={showPassword ? "text" : "password"} minLength={8} maxLength={128} autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="At least 8 characters" value={form.password} onChange={(event) => updateField("password", event.currentTarget.value)} /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((show) => !show)}>{showPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button></div></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="button-dark full-width login-submit" disabled={loading}>{loading ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}<ArrowRight size={16} /></button>
        </form>

        <p className="login-switch">{mode === "login" ? "New to FORM/01?" : "Already have an account?"}<button type="button" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(null); setNotice(null); }}>{mode === "login" ? "Create an account" : "Sign in"}</button></p>
        <p className="login-terms">By continuing, you agree to our <a href="#terms">Terms</a> and <a href="#privacy">Privacy Policy</a>.</p>
      </section>}
    </div>
  </dialog>;
}

function GoogleMark() {
  return <svg viewBox="0 0 48 48" aria-hidden="true" className="google-mark"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(4 4) scale(.82)"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.74 7.18l7.66 5.94c4.47-4.13 7.12-10.2 7.12-17.59Z"/><path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.97 23.97 0 0 0 0 21.56l7.98-6.19Z" transform="translate(4 4) scale(.82)"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.86l-7.66-5.94c-2.13 1.43-4.86 2.3-8.25 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" transform="translate(4 4) scale(.82)"/></svg>;
}
