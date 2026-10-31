"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";

import { useAuth } from "@/components/auth-context";
import { getAuthProviders, getGoogleAuthUrl, logIn, logOut, signUp, type AuthProviders } from "@/lib/api";

type Mode = "login" | "signup";

const authMessages: Record<string, string> = {
  google_not_configured: "Google sign-in hasn’t been enabled on the server yet.",
  google_cancelled: "Google sign-in was cancelled. You can try again or use email.",
  google_state: "That sign-in link expired or could not be verified. Please try again.",
  google_email_unverified: "Google couldn’t verify that email address. Try another account.",
  google_failed: "We couldn’t sign you in with Google. Please try again.",
  auth_not_configured: "Account sign-in is temporarily unavailable.",
};

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [providers, setProviders] = useState<AuthProviders>({ google: false });
  const [providerStatus, setProviderStatus] = useState<"loading" | "ready">("loading");
  const { user, setUser, authLoading } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getAuthProviders().then((result) => {
      if (active) {
        setProviders(result);
        setProviderStatus("ready");
      }
    }).catch(() => {
      if (active) setProviderStatus("ready");
    });

    const errorCode = new URLSearchParams(window.location.search).get("error");
    if (errorCode) setError(authMessages[errorCode] ?? "Sign-in didn’t finish. Please try again.");

    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!authLoading && user && new URLSearchParams(window.location.search).has("provider")) {
      setNotice("You’re signed in with Google.");
    }
  }, [authLoading, user]);

  function updateField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function returnPath() {
    const candidate = new URLSearchParams(window.location.search).get("next");
    return candidate?.startsWith("/") && !candidate.startsWith("//") ? candidate : "/";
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
      setUser(signedIn);
      router.replace(returnPath());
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

  return <main className="login-page">
    <section className="login-story" aria-label="FORM/01 denim studio">
      <Image src="/form01-campaign.jpg" alt="Everyday denim, worn with ease" fill loading="eager" fetchPriority="high" sizes="(max-width: 760px) 100vw, 50vw" />
      <div className="login-story-shade" />
      <Link href="/" className="login-wordmark">FORM/01</Link>
      <div className="login-story-copy"><span>FORM/01 · DENIM, MADE PERSONAL</span><h1>A fit that<br />feels right.</h1><p>I know how personal a good fit can feel.</p></div>
      <Link href="/" className="login-back-link"><ArrowLeft size={14} /> Back to the store</Link>
    </section>

    <section className="login-panel" aria-labelledby="login-heading">
      {user ? <div className="login-form-wrap signed-in-state"><div className="login-mark-small">FORM/01</div><p className="eyebrow">Your account</p><h2 id="login-heading">You&apos;re signed in.</h2><p className="login-intro">Welcome back, {user.name}. Your account is ready when you are.</p>{notice && <p className="login-notice" role="status">{notice}</p>}<Link href="/" className="button-dark full-width">Continue shopping <ArrowRight size={16} /></Link><button type="button" className="login-signout" onClick={signOut} disabled={loading}>{loading ? "Signing out…" : "Sign out"}</button></div> : authLoading ? <div className="login-form-wrap"><div className="login-mark-small">FORM/01</div><p className="eyebrow">Your account</p><h2 id="login-heading">Checking your account…</h2></div> : <div className="login-form-wrap">
        <div className="login-mark-small">FORM/01</div>
        <p className="eyebrow">A good fit, made easier.</p>
        <h2 id="login-heading">{mode === "login" ? "Welcome back." : "Make yourself at home."}</h2>
        <p className="login-intro">{mode === "login" ? "Sign in to continue to your bag and saved items." : "Create an account to use your bag and save pairs for later."}</p>

        {notice && <p className="login-notice" role="status">{notice}</p>}
        <div className="social-login-options">
          {providers.google ? <a href={getGoogleAuthUrl()} className="social-login-button"><GoogleMark /> Continue with Google</a> : <button type="button" className="social-login-button disabled" disabled title="Add Google OAuth credentials to the backend environment to enable this option"><GoogleMark />{providerStatus === "loading" ? "Checking Google sign-in…" : "Continue with Google"}</button>}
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
      </div>}
    </section>
  </main>;
}

function GoogleMark() {
  return <svg viewBox="0 0 48 48" aria-hidden="true" className="google-mark"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(4 4) scale(.82)"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.74 7.18l7.66 5.94c4.47-4.13 7.12-10.2 7.12-17.59Z"/><path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.97 23.97 0 0 0 0 21.56l7.98-6.19Z" transform="translate(4 4) scale(.82)"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.86l-7.66-5.94c-2.13 1.43-4.86 2.3-8.25 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" transform="translate(4 4) scale(.82)"/></svg>;
}
