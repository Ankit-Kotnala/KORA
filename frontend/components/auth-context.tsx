"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";

import { getCurrentUser, type AuthUser } from "@/lib/api";

type AuthContextValue = {
  user: AuthUser | null;
  authLoading: boolean;
  setUser: (user: AuthUser | null) => void;
  authDialogOpen: boolean;
  authDialogMessage: string | null;
  openAuthDialog: (options?: { message?: string; onSuccess?: () => void }) => void;
  closeAuthDialog: () => void;
  completeSignIn: (user: AuthUser) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider.");
  return auth;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [authDialogMessage, setAuthDialogMessage] = useState<string | null>(null);
  const pendingSuccessAction = useRef<(() => void) | null>(null);
  const userRevision = useRef(0);
  const setUser = useCallback((nextUser: AuthUser | null) => {
    userRevision.current += 1;
    setUserState(nextUser);
  }, []);

  const openAuthDialog = useCallback((options?: { message?: string; onSuccess?: () => void }) => {
    pendingSuccessAction.current = options?.onSuccess ?? null;
    setAuthDialogMessage(options?.message ?? null);
    setAuthDialogOpen(true);
  }, []);

  const closeAuthDialog = useCallback(() => {
    pendingSuccessAction.current = null;
    setAuthDialogMessage(null);
    setAuthDialogOpen(false);
  }, []);

  const completeSignIn = useCallback((signedInUser: AuthUser) => {
    setUser(signedInUser);
    setAuthDialogMessage(null);
    setAuthDialogOpen(false);
    const onSuccess = pendingSuccessAction.current;
    pendingSuccessAction.current = null;
    if (onSuccess) window.setTimeout(onSuccess, 0);
  }, [setUser]);

  useEffect(() => {
    let active = true;
    const revision = userRevision.current;
    getCurrentUser().then((currentUser) => {
      if (active && revision === userRevision.current) setUserState(currentUser);
    }).catch(() => {
      if (active && revision === userRevision.current) setUserState(null);
    }).finally(() => {
      if (active) setAuthLoading(false);
    });
    return () => { active = false; };
  }, []);

  return <AuthContext.Provider value={{ user, authLoading, setUser, authDialogOpen, authDialogMessage, openAuthDialog, closeAuthDialog, completeSignIn }}>{children}</AuthContext.Provider>;
}
